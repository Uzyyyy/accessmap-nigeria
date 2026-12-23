import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'

const AdminDashboard = () => {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalReports: 0,
    pendingReports: 0,
    verifiedReports: 0,
    disputedReports: 0,
    rejectedReports: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setLoading(true)
        const [usersRes, allReportsRes, pendingRes, verifiedRes, disputedRes, rejectedRes] = await Promise.all([
          api.getUsers(1, 1),
          api.getAllReports(1, 1, ''),
          api.getAllReports(1, 1, 'pending'),
          api.getAllReports(1, 1, 'verified'),
          api.getAllReports(1, 1, 'disputed'),
          api.getAllReports(1, 1, 'rejected'),
        ])

        setStats({
          totalUsers: usersRes.data?.total || 0,
          totalReports: allReportsRes.data?.total || 0,
          pendingReports: pendingRes.data?.total || 0,
          verifiedReports: verifiedRes.data?.total || 0,
          disputedReports: disputedRes.data?.total || 0,
          rejectedReports: rejectedRes.data?.total || 0,
        })
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchStats()
  }, [])

  if (loading) {
    return (
      <section className="bg-background text-foreground">
        <main className="max-w-7xl mx-auto py-12 px-6">
          <div className="flex items-center justify-center h-64">
            <p className="text-muted-foreground">Loading dashboard...</p>
          </div>
        </main>
      </section>
    )
  }

  if (error) {
    return (
      <section className="bg-background text-foreground">
        <main className="max-w-7xl mx-auto py-12 px-6">
          <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-6 text-center">
            <h2 className="text-xl font-bold text-destructive mb-2">Failed to load dashboard</h2>
            <p className="text-muted-foreground">{error}</p>
          </div>
        </main>
      </section>
    )
  }

  const statCards = [
    { label: 'Total Users', value: stats.totalUsers, href: '/admin/users' },
    { label: 'Total Reports', value: stats.totalReports, href: '/admin/reports' },
    { label: 'Pending', value: stats.pendingReports, href: '/admin/reports?status=pending' },
    { label: 'Verified', value: stats.verifiedReports, href: '/admin/reports?status=verified' },
    { label: 'Disputed', value: stats.disputedReports, href: '/admin/reports?status=disputed' },
    { label: 'Rejected', value: stats.rejectedReports, href: '/admin/reports?status=rejected' },
    { label: 'Locations', href: '/admin/locations' },
  ]

  return (
    <section className="bg-background text-foreground min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
      <main className="max-w-7xl mx-auto py-6 px-4 break-words">
        <h1 className="text-3xl font-bold mb-8">Admin Dashboard</h1>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 mb-8">
          {statCards.map((card) => (
            <Link
              key={card.label}
              to={card.href}
              className="rounded-xl border border-border bg-background p-6 hover:border-primary/50 transition-colors"
            >
              <p className="text-sm text-muted-foreground mb-1">{card.label}</p>
              <p className="text-3xl font-bold">{card.value}</p>
            </Link>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Link
            to="/admin/reports"
            className="rounded-xl border border-border bg-background p-6 hover:border-primary/50 transition-colors text-center"
          >
            <h3 className="text-lg font-semibold mb-2">Manage Reports</h3>
            <p className="text-muted-foreground">View, approve, reject, or delete reports</p>
          </Link>
          <Link
            to="/admin/users"
            className="rounded-xl border border-border bg-background p-6 hover:border-primary/50 transition-colors text-center"
          >
            <h3 className="text-lg font-semibold mb-2">Manage Users</h3>
            <p className="text-muted-foreground">View all registered users</p>
          </Link>
          <Link
            to="/admin/locations"
            className="rounded-xl border border-border bg-background p-6 hover:border-primary/50 transition-colors text-center"
          >
            <h3 className="text-lg font-semibold mb-2">Manage Locations</h3>
            <p className="text-muted-foreground">View and filter all locations</p>
          </Link>
        </div>
      </main>
    </section>
  )
}

export default AdminDashboard