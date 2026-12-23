import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { LogoutButton } from './Button.jsx'
import { NavLink } from 'react-router-dom'
import { useOfflineQueue } from '../hooks/useOfflineQueue.js'

const Header = () => {
  const { user, isAuthenticated, loading } = useAuth()
  const navigate = useNavigate()
  const { pendingCount } = useOfflineQueue()

  if (loading) {
    return (
      <div className="h-16 w-full flex items-center justify-center text-sm">
        Loading...
      </div>
    )
  }

  const isHome = window.location.pathname === '/'

  return (
    <header className="border-b border-background/50 bg-background/80 backdrop-blur-sm sticky top-0 z-50 pb-[env(safe-area-inset-top)]">
      <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between sm:flex-row flex-col sm:items-center">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium tracking-wide text-foreground">
            AccessMap Nigeria
          </span>
        </div>

        <nav className="flex items-center gap-6">
  <NavLink to="/" end className={({ isActive }) => isActive ? 'text-primary font-medium' : 'text-muted-foreground hover:text-foreground'}>
    Home
  </NavLink>
  <NavLink to="/map" className={({ isActive }) => isActive ? 'text-primary font-medium' : 'text-muted-foreground hover:text-foreground'}>
    Map
  </NavLink>
  {isAuthenticated && pendingCount > 0 && (
    <NavLink to="/sync" className={({ isActive }) => isActive ? 'text-primary font-medium' : 'text-muted-foreground hover:text-foreground'}>
      Sync ({pendingCount})
    </NavLink>
  )}
  {isAuthenticated && user?.role === 'ADMIN' && (
    <NavLink to="/admin" className={({ isActive }) => isActive ? 'text-primary font-medium' : 'text-muted-foreground hover:text-foreground'}>
      Admin
    </NavLink>
  )}
  {isAuthenticated && user?.role === 'ADMIN' && (
    <NavLink to="/admin/locations" className={({ isActive }) => isActive ? 'text-primary font-medium' : 'text-muted-foreground hover:text-foreground'}>
      Locations
    </NavLink>
  )}
</nav>

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <span className="text-sm text-muted-foreground">
                Welcome, {user?.name || 'User'}
              </span>
              <LogoutButton />
            </>
          ) : (
            <>
              <NavLink
                to="/login"
                className="text-sm hover:text-primary"
              >
                Login
              </NavLink>
              <NavLink
                to="/register"
                className="text-sm bg-primary/10 text-primary hover:bg-primary/20 rounded px-3 py-1.5 text-sm"
              >
                Register
              </NavLink>
              </>
          )}
        </div>
      </div>

      {/* Mobile menu */}
      <nav className="hidden sm:hidden mt-8 sm:mt-0">
        <div className="menu-down flex flex-col gap-3 p-4 bg-background border-t border-border">
          <NavLink
            to="/"
            end
            className={`block h-11 ${isHome ? 'font-medium text-primary' : 'hover:text-primary text-muted-foreground'}`}
          >
            Home
          </NavLink>
          <NavLink
            to="/map"
            className={`block h-11 ${window.location.pathname === '/map' ? 'font-medium text-primary' : 'hover:text-primary text-muted-foreground'}`}
          >
            Map
          </NavLink>
          {isAuthenticated ? (
            <>
            {pendingCount > 0 && (
              <NavLink
                to="/sync"
                className="block h-11 hover:text-primary text-muted-foreground"
              >
                Sync ({pendingCount})
              </NavLink>
            )}
            {user?.role === 'ADMIN' && (
              <NavLink
                to="/admin"
                className="block h-11 hover:text-primary text-muted-foreground"
              >
                Admin
              </NavLink>
            )}
            {user?.role === 'ADMIN' && (
              <NavLink
                to="/admin/locations"
                className="block h-11 hover:text-primary text-muted-foreground"
              >
                Locations
              </NavLink>
            )}
            <span className="block h-11 text-sm text-muted-foreground">
              Welcome, {user?.name || 'User'}
            </span>
            <LogoutButton />
            </>
          ) : (
            <>
            <NavLink to="/login" className="block h-11 hover:text-primary text-muted-foreground">
              Login
            </NavLink>
            <NavLink to="/register" className="block h-11 hover:text-primary text-muted-foreground">
              Register
            </NavLink>
            </>
          )}
        </div>
      </nav>
    </header>
  )
}

export default Header