import api, { getCachedUser, getToken } from '../services/api.js'
import {
  createId,
  listItems,
  removeItem,
  updateItem,
} from './offlineQueue.js'

const LOCK_NAME = 'accessmap-sync'
const STORAGE_LOCK_KEY = 'accessmap_sync_lock'
const STORAGE_LOCK_TTL = 5 * 60 * 1000
const BASE_RETRY_DELAY = 30 * 1000
const MAX_RETRY_DELAY = 15 * 60 * 1000

let activeSyncPromise = null
let backoffUntil = 0

const acquireStorageLock = () => {
  try {
    const now = Date.now()
    const raw = localStorage.getItem(STORAGE_LOCK_KEY)
    if (raw) {
      try {
        const existing = JSON.parse(raw)
        if (existing && existing.expiresAt > now) return null
      } catch (err) {
        // Corrupt lock value, overwrite it
      }
    }
    const owner = createId()
    localStorage.setItem(
      STORAGE_LOCK_KEY,
      JSON.stringify({ owner, expiresAt: now + STORAGE_LOCK_TTL })
    )
    const stored = JSON.parse(localStorage.getItem(STORAGE_LOCK_KEY) || 'null')
    if (!stored || stored.owner !== owner) return null
    return () => {
      try {
        const current = JSON.parse(localStorage.getItem(STORAGE_LOCK_KEY) || 'null')
        if (current && current.owner === owner) {
          localStorage.removeItem(STORAGE_LOCK_KEY)
        }
      } catch (err) {
        // Ignore lock release errors
      }
    }
  } catch (err) {
    // Storage unavailable: continue without a lock
    return () => {}
  }
}

const withSyncLock = async (fn) => {
  if (
    typeof navigator !== 'undefined' &&
    navigator.locks &&
    typeof navigator.locks.request === 'function'
  ) {
    try {
      return await navigator.locks.request(
        LOCK_NAME,
        { ifAvailable: true },
        async (lock) => {
          if (!lock) return { skipped: true, reason: 'locked' }
          return fn()
        }
      )
    } catch (err) {
      // Fall back to the storage lock below
    }
  }

  const release = acquireStorageLock()
  if (!release) return { skipped: true, reason: 'locked' }
  try {
    return await fn()
  } finally {
    release()
  }
}

const toUploadFile = (photo) => {
  const blob = photo.blob
  const extension =
    blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'
  const name = photo.name || blob.name || `photo.${extension}`
  if (typeof File !== 'undefined') {
    return new File([blob], name, { type: blob.type || 'image/jpeg' })
  }
  return blob
}

const markAllNeedsLogin = async (userId) => {
  const items = await listItems(userId)
  for (const item of items) {
    await updateItem(item.id, {
      status: 'needs-login',
      lastError: 'Please log in again to send this item.',
      nextAttemptAt: 0,
    })
  }
}

const handleItemError = async (item, error, userId) => {
  const status = error?.status

  if (status === 401) {
    await markAllNeedsLogin(userId)
    try {
      window.dispatchEvent(new Event('accessmap:unauthorized'))
    } catch (err) {
      // Ignore event errors
    }
    return { outcome: 'needs-login', stop: true }
  }

  if (status === 409 && (item.type === 'vote' || item.type === 'rating')) {
    await removeItem(item.id)
    return { outcome: 'synced' }
  }

  if (typeof status === 'number' && status >= 400 && status < 500) {
    await updateItem(item.id, {
      status: 'failed',
      lastError: error.message || 'Request failed',
      nextAttemptAt: 0,
    })
    return { outcome: 'failed' }
  }

  const attempts = (Number(item.attempts) || 0) + 1
  const delay = Math.min(BASE_RETRY_DELAY * 2 ** (attempts - 1), MAX_RETRY_DELAY)
  const nextAttemptAt = Date.now() + delay
  await updateItem(item.id, {
    status: 'pending',
    lastError: error.message || 'Network error. Will retry.',
    attempts,
    nextAttemptAt,
  })
  backoffUntil = nextAttemptAt
  return { outcome: 'retry', stop: true }
}

const processItem = async (item, userId) => {
  try {
    if (item.type === 'report') {
      await api.submitReport({
        location_id: item.payload.location_id,
        report_type: item.payload.report_type,
        description: item.payload.description,
        client_request_id: item.id,
      })
      await removeItem(item.id)
      return { outcome: 'synced' }
    }

    if (item.type === 'rating') {
      await api.createRating(
        item.payload.location_id,
        item.payload.rating,
        item.payload.comment,
        item.id
      )
      await removeItem(item.id)
      return { outcome: 'synced' }
    }

    if (item.type === 'vote') {
      if (item.payload.action === 'dispute') {
        await api.disputeReport(item.payload.report_id)
      } else {
        await api.verifyReport(item.payload.report_id)
      }
      await removeItem(item.id)
      return { outcome: 'synced' }
    }

    if (item.type === 'photo') {
      const photo = item.photos?.[0]
      if (!photo || !photo.blob) {
        const error = new Error('Photo data is missing.')
        error.status = 400
        throw error
      }
      await api.uploadLocationImage(
        item.payload.location_id,
        toUploadFile(photo),
        item.payload.alt_text || 'Photo',
        item.payload.client_request_id || item.id
      )
      await removeItem(item.id)
      return { outcome: 'synced' }
    }

    if (item.type === 'location') {
      let photos = (item.photos || []).map((photo) => ({ ...photo }))
      let needsPhotoIdPersist = false
      photos = photos.map((photo) => {
        if (photo.client_request_id) return photo
        needsPhotoIdPersist = true
        return { ...photo, client_request_id: createId() }
      })
      if (needsPhotoIdPersist) {
        await updateItem(item.id, { photos })
      }

      let payload = { ...item.payload }
      let locationId = payload.location_id
      if (locationId == null) {
        const created = await api.createLocationWithReport(
          payload.name,
          payload.description,
          payload.address,
          payload.feature_type,
          payload.latitude,
          payload.longitude,
          payload.report_description,
          item.id
        )
        locationId = created?.data?.location?.id
        if (locationId == null) {
          throw new Error('Location response was invalid')
        }
        payload = { ...payload, location_id: locationId }
        await updateItem(item.id, { payload, photos })
      }

      while (photos.length > 0) {
        const photo = photos[0]
        await api.uploadLocationImage(
          locationId,
          toUploadFile(photo),
          photo.alt_text || 'Photo',
          photo.client_request_id
        )
        photos = photos.slice(1)
        await updateItem(item.id, { payload, photos })
      }

      await removeItem(item.id)
      return { outcome: 'synced' }
    }

    await updateItem(item.id, {
      status: 'failed',
      lastError: 'This item cannot be sent.',
      nextAttemptAt: 0,
    })
    return { outcome: 'failed' }
  } catch (error) {
    return handleItemError(item, error, userId)
  }
}

export const syncNow = async ({ manual = false } = {}) => {
  if (activeSyncPromise) return activeSyncPromise
  if (!manual && Date.now() < backoffUntil) {
    return { skipped: true, reason: 'backoff' }
  }

  const run = async () => {
    const summary = { synced: 0, failed: 0, needsLogin: 0 }

    const result = await withSyncLock(async () => {
      if (!getToken()) return { skipped: true, reason: 'no-user' }
      const cachedUser = getCachedUser()
      if (!cachedUser || cachedUser.id == null) {
        return { skipped: true, reason: 'no-user' }
      }
      const userId = cachedUser.id
      const now = Date.now()
      const items = await listItems(userId)
      const eligible = items.filter(
        (item) =>
          item.status === 'pending' &&
          (manual || !item.nextAttemptAt || item.nextAttemptAt <= now)
      )

      for (const item of eligible) {
        if (!getToken()) break
        const currentCached = getCachedUser()
        if (!currentCached || String(currentCached.id) !== String(userId)) break

        const outcome = await processItem(item, userId)
        if (outcome.outcome === 'synced') {
          summary.synced += 1
          backoffUntil = 0
        } else if (outcome.outcome === 'failed') {
          summary.failed += 1
        } else if (outcome.outcome === 'needs-login') {
          summary.needsLogin += 1
        }
        if (outcome.stop) break
      }

      return summary
    })

    if (result && result.skipped) return result

    const finalSummary = result || summary
    if (finalSummary.synced > 0) {
      try {
        window.dispatchEvent(
          new CustomEvent('accessmap:synced', { detail: finalSummary })
        )
      } catch (err) {
        // Ignore event errors
      }
    }
    return finalSummary
  }

  activeSyncPromise = run()
    .catch((err) => ({ skipped: true, error: err?.message || 'Sync failed' }))
    .finally(() => {
      activeSyncPromise = null
    })
  return activeSyncPromise
}

export const isSyncBackedOff = () => Date.now() < backoffUntil
