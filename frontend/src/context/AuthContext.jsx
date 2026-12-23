import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import api, {
  clearToken,
  getToken,
  clearApiCache,
  getCachedUser,
  setCachedUser,
  clearCachedUser,
} from '../services/api.js'
import { markUserNeedsLogin, resetNeedsLogin } from '../utils/offlineQueue.js'

const AuthContext = createContext({
  user: null,
  isAuthenticated: false,
  loading: true,
  login: () => {},
  logout: () => {},
})

const useAuth = () => useContext(AuthContext)

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [loading, setLoading] = useState(true)
  const checkingRef = useRef(false)

  const restoreCachedUser = useCallback(() => {
    const cached = getCachedUser()
    if (cached) {
      setUser(cached)
      setIsAuthenticated(true)
      return true
    }
    return false
  }, [])

  const checkAuth = useCallback(
    async ({ showLoading = false } = {}) => {
      if (!getToken()) {
        setUser(null)
        setIsAuthenticated(false)
        if (showLoading) setLoading(false)
        return
      }

      if (checkingRef.current) return
      checkingRef.current = true

      try {
        const data = await api.getCurrentUser()
        const currentUser = data.data.user
        setUser(currentUser)
        setIsAuthenticated(true)
        setCachedUser(currentUser)
      } catch (error) {
        if (error && error.status === 401) {
          const cached = getCachedUser()
          if (cached?.id != null) {
            try {
              await markUserNeedsLogin(cached.id)
            } catch (err) {
              // Ignore queue update errors
            }
          }
          clearToken()
          clearCachedUser()
          setUser(null)
          setIsAuthenticated(false)
        } else if (!restoreCachedUser()) {
          clearToken()
          clearCachedUser()
          setUser(null)
          setIsAuthenticated(false)
        }
      } finally {
        checkingRef.current = false
        if (showLoading) setLoading(false)
      }
    },
    [restoreCachedUser]
  )

  useEffect(() => {
    checkAuth({ showLoading: true })

    const handleOnline = () => {
      checkAuth()
    }
    const handleUnauthorized = () => {
      clearToken()
      clearCachedUser()
      setUser(null)
      setIsAuthenticated(false)
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener('accessmap:unauthorized', handleUnauthorized)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('accessmap:unauthorized', handleUnauthorized)
    }
  }, [checkAuth])

  const login = async (email, password) => {
    const data = await api.login(email, password)
    const currentUser = data.data.user
    try {
      await resetNeedsLogin(currentUser?.id)
    } catch (err) {
      // Ignore queue reset errors
    }
    setCachedUser(currentUser)
    setUser(currentUser)
    setIsAuthenticated(true)
    return data.data
  }

  const logout = async () => {
    clearToken()
    clearCachedUser()
    try {
      await clearApiCache()
    } catch (err) {
      // Ignore cache clearing errors
    }
    setUser(null)
    setIsAuthenticated(false)
  }

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated, loading, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export { AuthProvider, useAuth }
