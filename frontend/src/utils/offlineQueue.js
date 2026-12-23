const DB_NAME = 'accessmap-offline'
const DB_VERSION = 1
const STORE_NAME = 'queue'

export const MAX_ITEMS_PER_USER = 25
export const MAX_TOTAL_PHOTO_BYTES = 30 * 1024 * 1024
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const VALID_TYPES = ['report', 'rating', 'vote', 'location', 'photo']

let dbPromise = null

export const createId = () => {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID()
    }
  } catch (err) {
    // Fall through to manual generator
  }
  const bytes = new Uint8Array(16)
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(bytes)
    } else {
      for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256)
    }
  } catch (err) {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`
}

const dispatchQueueChanged = () => {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('accessmap:queue-changed'))
    }
  } catch (err) {
    // Ignore event errors
  }
}

const openDb = () => {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available'))
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      let request
      try {
        request = indexedDB.open(DB_NAME, DB_VERSION)
      } catch (err) {
        reject(err)
        return
      }
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
          store.createIndex('userId', 'userId', { unique: false })
          store.createIndex('status', 'status', { unique: false })
        }
      }
      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => {
          db.close()
          dbPromise = null
        }
        resolve(db)
      }
      request.onerror = () => reject(request.error || new Error('Could not open storage'))
      request.onblocked = () => reject(new Error('Storage is blocked'))
    }).catch((err) => {
      dbPromise = null
      throw err
    })
  }
  return dbPromise
}

const getAllUnsafe = async () => {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const request = tx.objectStore(STORE_NAME).getAll()
    request.onsuccess = () => resolve(request.result || [])
    request.onerror = () => reject(request.error || new Error('Could not read storage'))
    tx.onerror = () => reject(tx.error || new Error('Could not read storage'))
  })
}

const getAllItems = async () => {
  try {
    return await getAllUnsafe()
  } catch (err) {
    return []
  }
}

const sortItems = (items) =>
  [...items].sort((a, b) => {
    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0
    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0
    if (aTime !== bTime) return aTime - bTime
    return String(a.id).localeCompare(String(b.id))
  })

export async function listItems(userId) {
  if (userId == null) return []
  const items = await getAllItems()
  return sortItems(items.filter((item) => String(item.userId) === String(userId)))
}

export async function listNeedsLogin() {
  const items = await getAllItems()
  return sortItems(items.filter((item) => item.status === 'needs-login'))
}

export async function countPending(userId) {
  if (userId == null) return 0
  const items = await getAllItems()
  return items.filter((item) => String(item.userId) === String(userId)).length
}

const validatePhotos = (photos) => {
  if (!Array.isArray(photos)) return 0
  let total = 0
  for (const photo of photos) {
    if (!photo || !(typeof Blob !== 'undefined' && photo.blob instanceof Blob)) {
      throw new Error('A queued photo is invalid.')
    }
    if (!ALLOWED_PHOTO_TYPES.includes(photo.blob.type)) {
      throw new Error('Photos must be JPG, PNG or WebP.')
    }
    if (photo.blob.size > MAX_PHOTO_BYTES) {
      throw new Error('Each photo must be 5 MB or smaller.')
    }
    total += photo.blob.size
  }
  return total
}

export async function addItem(item) {
  if (!item || item.userId == null) {
    throw new Error('You need to be logged in to save this on your device.')
  }
  if (!VALID_TYPES.includes(item.type)) {
    throw new Error('This item cannot be saved offline.')
  }

  const photos = Array.isArray(item.photos) ? item.photos : []
  const newPhotoBytes = validatePhotos(photos)

  let existingDbItems
  try {
    existingDbItems = await getAllUnsafe()
  } catch (err) {
    throw new Error('Could not save on this device. Your browser storage is unavailable.')
  }

  const userItems = existingDbItems.filter((entry) => String(entry.userId) === String(item.userId))
  if (userItems.length >= MAX_ITEMS_PER_USER) {
    throw new Error(
      `You can save at most ${MAX_ITEMS_PER_USER} items on this device. Sync or discard some first.`
    )
  }

  const existingPhotoBytes = userItems.reduce(
    (sum, entry) =>
      sum +
      (Array.isArray(entry.photos)
        ? entry.photos.reduce((photoSum, photo) => photoSum + (Number(photo?.blob?.size) || 0), 0)
        : 0),
    0
  )
  if (existingPhotoBytes + newPhotoBytes > MAX_TOTAL_PHOTO_BYTES) {
    throw new Error(
      'You can save at most 30 MB of photos on this device. Sync or discard some first.'
    )
  }

  const record = {
    id: item.id || createId(),
    userId: item.userId,
    type: item.type,
    payload: item.payload || {},
    photos,
    createdAt: item.createdAt || new Date().toISOString(),
    status: item.status || 'pending',
    attempts: Number(item.attempts) || 0,
    lastError: item.lastError || '',
    nextAttemptAt: Number(item.nextAttemptAt) || 0,
  }

  try {
    const db = await openDb()
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const request = store.put(record)
      request.onerror = () => reject(request.error || new Error('Could not save item'))
      tx.onerror = () => reject(tx.error || new Error('Could not save item'))
      tx.oncomplete = () => resolve()
    })
  } catch (err) {
    throw new Error('Could not save on this device. Your browser storage may be unavailable or full.')
  }

  dispatchQueueChanged()
  return record
}

export async function updateItem(id, patch) {
  if (id == null) return null
  try {
    const db = await openDb()
    const updated = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      let result = null
      const request = store.get(id)
      request.onerror = () => reject(request.error || new Error('Could not read item'))
      request.onsuccess = () => {
        const current = request.result
        if (!current) {
          resolve(null)
          return
        }
        result = { ...current, ...patch }
        try {
          store.put(result)
        } catch (err) {
          reject(err)
        }
      }
      tx.onerror = () => reject(tx.error || new Error('Could not update item'))
      tx.oncomplete = () => resolve(result)
    })
    if (updated) dispatchQueueChanged()
    return updated
  } catch (err) {
    return null
  }
}

export async function removeItem(id) {
  if (id == null) return false
  try {
    const db = await openDb()
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const request = tx.objectStore(STORE_NAME).delete(id)
      request.onerror = () => reject(request.error || new Error('Could not remove item'))
      tx.onerror = () => reject(tx.error || new Error('Could not remove item'))
      tx.oncomplete = () => resolve()
    })
    dispatchQueueChanged()
    return true
  } catch (err) {
    return false
  }
}

export async function markUserNeedsLogin(userId) {
  if (userId == null) return false
  try {
    const items = await listItems(userId)
    for (const item of items) {
      await updateItem(item.id, {
        status: 'needs-login',
        lastError: 'Please log in again to send this item.',
        nextAttemptAt: 0,
      })
    }
    return true
  } catch (err) {
    return false
  }
}

export async function resetNeedsLogin(userId) {
  if (userId == null) return false
  try {
    const items = await listItems(userId)
    const needsLogin = items.filter((item) => item.status === 'needs-login')
    if (needsLogin.length === 0) return true
    for (const item of needsLogin) {
      await updateItem(item.id, {
        status: 'pending',
        lastError: '',
        attempts: 0,
        nextAttemptAt: 0,
      })
    }
    return true
  } catch (err) {
    return false
  }
}

export async function clearUser(userId) {
  if (userId == null) return false
  try {
    const db = await openDb()
    const all = await getAllUnsafe()
    const ids = all
      .filter((item) => String(item.userId) === String(userId))
      .map((item) => item.id)
    if (ids.length === 0) return true
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      ids.forEach((id) => store.delete(id))
      tx.onerror = () => reject(tx.error || new Error('Could not clear items'))
      tx.oncomplete = () => resolve()
    })
    dispatchQueueChanged()
    return true
  } catch (err) {
    return false
  }
}

export function notifyQueueChanged() {
  dispatchQueueChanged()
}

export const isNetworkFailure = (err) =>
  !err || err.status == null || err instanceof TypeError

export const getQueueStatusLabel = (item) => {
  if (!item) return ''
  if (item.status === 'failed') {
    return `Failed: ${item.lastError || 'Request failed'}`
  }
  if (item.status === 'needs-login') return 'Log in again...'
  return 'Waiting to sync'
}
