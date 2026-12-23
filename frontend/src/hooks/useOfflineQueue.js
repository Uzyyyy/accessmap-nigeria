import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { useOnlineStatus } from './useOnlineStatus.js'
import { listItems, listNeedsLogin } from '../utils/offlineQueue.js'
import { syncNow } from '../utils/syncEngine.js'

const SYNC_INTERVAL_MS = 60000
const ALL_SENT_VISIBLE_MS = 5000

export function useOfflineQueue() {
  const { user, isAuthenticated, loading: authLoading } = useAuth()
  const isOnline = useOnlineStatus()
  const userId = user?.id ?? null

  const [items, setItems] = useState([])
  const [needsLoginTotal, setNeedsLoginTotal] = useState(0)
  const [syncing, setSyncing] = useState(false)
  const [syncingCount, setSyncingCount] = useState(0)
  const [lastSyncedAt, setLastSyncedAt] = useState(0)

  const refresh = useCallback(async () => {
    if (isAuthenticated && userId != null) {
      setItems(await listItems(userId))
    } else {
      setItems([])
    }
    const needsLogin = await listNeedsLogin()
    setNeedsLoginTotal(needsLogin.length)
  }, [isAuthenticated, userId])

  const runSync = useCallback(
    async ({ manual = false } = {}) => {
      if (!isAuthenticated || !isOnline || userId == null) {
        return { skipped: true }
      }

      const all = await listItems(userId)
      const pending = all.filter((item) => item.status === 'pending')
      if (pending.length === 0) return { skipped: true }

      setSyncing(true)
      setSyncingCount(pending.length)
      try {
        return await syncNow({ manual })
      } catch (err) {
        return { skipped: true, error: err?.message || 'Sync failed' }
      } finally {
        setSyncing(false)
        await refresh()
      }
    },
    [isAuthenticated, isOnline, userId, refresh]
  )

  const manualSync = useCallback(() => runSync({ manual: true }), [runSync])

  useEffect(() => {
    refresh()

    const handleQueueChanged = () => {
      refresh()
    }
    const handleSynced = () => {
      setLastSyncedAt(Date.now())
      refresh()
    }

    window.addEventListener('accessmap:queue-changed', handleQueueChanged)
    window.addEventListener('accessmap:synced', handleSynced)
    return () => {
      window.removeEventListener('accessmap:queue-changed', handleQueueChanged)
      window.removeEventListener('accessmap:synced', handleSynced)
    }
  }, [refresh])

  useEffect(() => {
    if (!lastSyncedAt) return undefined
    const timer = setTimeout(() => setLastSyncedAt(0), ALL_SENT_VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [lastSyncedAt])

  // App start, login, and coming back online
  useEffect(() => {
    if (!isAuthenticated || !isOnline || authLoading) return
    runSync({ manual: true })
  }, [isAuthenticated, isOnline, authLoading, userId, runSync])

  // When the tab becomes visible again
  useEffect(() => {
    if (!isAuthenticated) return undefined
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && isOnline) {
        runSync()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [isAuthenticated, isOnline, runSync])

  // Periodic retry while online
  useEffect(() => {
    if (!isAuthenticated || !isOnline) return undefined
    const timer = setInterval(() => {
      runSync()
    }, SYNC_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [isAuthenticated, isOnline, runSync])

  const needsLoginCount = isAuthenticated
    ? items.filter((item) => item.status === 'needs-login').length
    : authLoading
      ? 0
      : needsLoginTotal

  return {
    items,
    pendingCount: isAuthenticated ? items.length : 0,
    pendingItems: items.filter((item) => item.status === 'pending'),
    needsLoginCount,
    needsLoginTotal,
    syncing,
    syncingCount,
    lastSyncedAt,
    isOnline,
    authLoading,
    refresh,
    syncNow: manualSync,
  }
}

export default useOfflineQueue
