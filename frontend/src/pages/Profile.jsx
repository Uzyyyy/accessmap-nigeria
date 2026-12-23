import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

import api from '../services/api.js'

const Profile = () => {
  const { isAuthenticated, loading: authLoading } = useAuth()

  const [profile, setProfile] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isAuthenticated) return

    const loadProfile = async () => {
      setIsLoading(true)
      try {
        const data = await api.getCurrentUser()
        setProfile(data.data.user)
      } catch (err) {
        setError(err.message)
      } finally {
        setIsLoading(false)
      }
    }

    loadProfile()
  }, [isAuthenticated])

  if (authLoading) {
    return <p className="p-6">Loading...</p>
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (isLoading) {
    return (
      <section className="bg-background text-foreground min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
        <main className="max-w-7xl mx-auto py-6 px-4 break-words">
          <p>Loading profile...</p>
        </main>
      </section>
    )
  }

  if (error || !profile) {
    return (
      <section className="bg-background text-foreground min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
        <main className="max-w-7xl mx-auto py-6 px-4 break-words">
          <div className="rounded-md border border-red-200 p-6 text-red-800">
            {error || 'Could not load your profile'}
          </div>
        </main>
      </section>
    )
  }

  return (
    <section className="bg-background text-foreground min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
      <main className="max-w-7xl mx-auto py-6 px-4 break-words">
        <div className="rounded-2xl bg-gradient-to-br from-primary/5 to-background/50 border border-border p-8 md:p-12">
          <h2 className="text-2xl font-bold mb-6">My Profile</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-2">Name</h3>
              <p className="text-lg font-medium">{profile.name}</p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-2">Email</h3>
              <p className="text-lg font-medium">{profile.email}</p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-2">Member since</h3>
              <p className="text-lg font-medium">
                {profile.created_at
                  ? new Date(profile.created_at).toLocaleDateString('en-GB', {
                      month: 'long',
                      year: 'numeric',
                    })
                  : 'Unknown'}
              </p>
            </div>
          </div>
        </div>
      </main>
    </section>
  )
}

export default Profile