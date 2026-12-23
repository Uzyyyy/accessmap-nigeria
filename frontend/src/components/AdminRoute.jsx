import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const AdminRoute = () => {
  const { user, isAuthenticated, loading } = useAuth()

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center text-sm">
        Loading...
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (user?.role !== 'ADMIN') {
    return (
      <div className="max-w-7xl mx-auto py-12 px-6 text-center">
        <h2 className="text-2xl font-bold mb-4 text-destructive">Not Authorized</h2>
        <p className="text-muted-foreground">You must be an administrator to access this page.</p>
      </div>
    )
  }

  return <Outlet />
}

export default AdminRoute