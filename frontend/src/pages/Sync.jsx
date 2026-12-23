import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useOfflineQueue } from '../hooks/useOfflineQueue.js'
import QueuedPhotoPreview from '../components/QueuedPhotoPreview.jsx'
import LoadingSpinner from '../components/LoadingSpinner.jsx'
import { removeItem, updateItem } from '../utils/offlineQueue.js'

const summarizeItem = (item) => {
  const payload = item.payload || {}
  if (item.type === 'report') {
    return `Report: ${payload.description || 'Issue report'}`
  }
  if (item.type === 'rating') {
    const comment = payload.comment ? ` - ${payload.comment}` : ''
    return `Rating: ${payload.rating} out of 5${comment}`
  }
  if (item.type === 'vote') {
    const action = payload.action === 'dispute' ? 'Dispute' : 'Confirmation'
    return `${action} for report #${payload.report_id}`
  }
  if (item.type === 'location') {
    return `Location: ${payload.name || 'Unnamed location'} (${payload.feature_type || 'Accessibility location'})`
  }
  if (item.type === 'photo') {
    return `Photo: ${payload.alt_text || 'Location photo'}`
  }
  return 'Saved item'
}

const Sync = () => {
  const { isAuthenticated, loading: authLoading } = useAuth()
  const {
    items,
    pendingItems,
    syncing,
    isOnline,
    refresh,
    syncNow,
  } = useOfflineQueue()

  if (authLoading) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  const handleRetry = async (item) => {
    await updateItem(item.id, {
      status: 'pending',
      lastError: '',
      attempts: 0,
      nextAttemptAt: 0,
    })
    await refresh()
    if (isOnline) {
      await syncNow()
    }
  }

  const handleDiscard = async (item) => {
    if (!window.confirm('Discard this saved item? This cannot be undone.')) return
    await removeItem(item.id)
    await refresh()
  }

  return (
    <main className="max-w-3xl mx-auto px-6 py-6 break-words min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold mb-1">Waiting to sync</h1>
          <p className="text-sm text-muted-foreground">
            Items saved on this device are sent automatically when you are online.
          </p>
        </div>
        <button
          type="button"
          onClick={syncNow}
          disabled={!isOnline || syncing || pendingItems.length === 0}
          className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {syncing ? 'Syncing...' : 'Sync now'}
        </button>
      </div>

      {!isOnline && (
        <div
          role="status"
          className="mb-6 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          You are offline. Saved items will sync automatically when you reconnect.
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-md border border-border p-6">
          <p className="text-sm text-muted-foreground">Nothing is waiting to sync.</p>
          <p className="mt-2 text-sm text-muted-foreground">
            <Link to="/map" className="underline underline-offset-2 hover:text-primary">
              Back to map
            </Link>
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const statusText =
              item.status === 'failed'
                ? `Failed: ${item.lastError || 'Request failed'}`
                : item.status === 'needs-login'
                  ? 'Log in again...'
                  : syncing
                    ? 'Syncing...'
                    : 'Waiting to sync'
            const statusClass =
              item.status === 'failed'
                ? 'text-red-700'
                : item.status === 'needs-login'
                  ? 'text-amber-800'
                  : 'text-muted-foreground'
            const createdLabel = item.createdAt
              ? new Date(item.createdAt).toLocaleString()
              : ''

            return (
              <li key={item.id} className="rounded-md border border-border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium break-words">{summarizeItem(item)}</p>
                    {createdLabel && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Saved {createdLabel}
                      </p>
                    )}
                  </div>
                  {item.status === 'failed' && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleRetry(item)}
                        className="min-h-[44px] rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDiscard(item)}
                        className="min-h-[44px] px-2 text-sm text-red-700 underline hover:text-red-900"
                      >
                        Discard
                      </button>
                    </div>
                  )}
                </div>

                <p role="status" className={`mt-2 text-sm ${statusClass}`}>
                  {statusText}
                </p>

                {Array.isArray(item.photos) && item.photos.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {item.photos.map((photo, index) => (
                      <QueuedPhotoPreview
                        key={`${item.id}-${index}`}
                        blob={photo.blob}
                        alt={photo.alt_text || item.payload?.alt_text || 'Queued photo'}
                        className="h-16 w-16 rounded-md border border-border object-cover"
                      />
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}

export default Sync
