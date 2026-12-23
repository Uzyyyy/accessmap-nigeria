import { Link, Outlet, ScrollRestoration } from 'react-router-dom'
import Header from '../components/Header.jsx'
import Footer from '../components/Footer.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useOfflineQueue } from '../hooks/useOfflineQueue.js'
import BackButton from '../components/BackButton.jsx'
import PageTransition from '../components/PageTransition.jsx'

const MainLayout = () => {
  const { isAuthenticated } = useAuth()
  const {
    isOnline,
    authLoading,
    pendingCount,
    pendingItems,
    needsLoginCount,
    needsLoginTotal,
    syncing,
    syncingCount,
    lastSyncedAt,
  } = useOfflineQueue()

  let banner = null
  let bannerClass = ''

  const offlineWaiting = isAuthenticated ? pendingCount : needsLoginTotal

  if (!isOnline) {
    banner = (
      <>
        You are offline. Showing saved data where available.
        {offlineWaiting > 0 ? ` ${offlineWaiting} item(s) waiting to sync.` : ''}
      </>
    )
    bannerClass = 'bg-amber-100 text-amber-900 border-b border-amber-200'
  } else if (!authLoading && !isAuthenticated && needsLoginCount > 0) {
    banner = (
      <>
        Log in again to send {needsLoginCount} saved item(s).{' '}
        <Link to="/login" className="font-medium underline underline-offset-2">
          Log in
        </Link>
      </>
    )
    bannerClass = 'bg-amber-100 text-amber-900 border-b border-amber-200'
  } else if (syncing && syncingCount > 0) {
    banner = `Syncing ${syncingCount} item(s)...`
    bannerClass = 'bg-primary/10 text-primary border-b border-primary/20'
  } else if (
    lastSyncedAt > 0 &&
    pendingItems.length === 0 &&
    pendingCount === 0 &&
    needsLoginCount === 0
  ) {
    banner = 'All saved items were sent.'
    bannerClass = 'bg-emerald-100 text-emerald-900 border-b border-emerald-200'
  }

  return (
    <div className="min-h-screen flex flex-col">
      {banner && (
        <div
          role="status"
          className={`fixed inset-x-0 top-0 z-[60] px-4 py-2 text-center text-sm shadow-sm ${bannerClass}`}
        >
          {banner}
        </div>
      )}
      <Header />
      <main className="flex-1">
        <BackButton />
        <PageTransition>
          <Outlet />
        </PageTransition>
        <ScrollRestoration />
      </main>
      <Footer />
    </div>
  )
}

export default MainLayout
