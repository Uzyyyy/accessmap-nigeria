import { useEffect, useState, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../services/api'

const STATUS_OPTIONS = ['', 'pending', 'verified', 'disputed', 'rejected']

const formatDate = (dateString) => {
  if (!dateString) return '—'
  return new Date(dateString).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const getStatusColor = (status) => {
  switch (status) {
    case 'pending':
      return 'bg-yellow-100 text-yellow-800 border-yellow-200'
    case 'verified':
      return 'bg-green-100 text-green-800 border-green-200'
    case 'disputed':
      return 'bg-orange-100 text-orange-800 border-orange-200'
    case 'rejected':
      return 'bg-red-100 text-red-800 border-red-200'
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200'
  }
}

const AdminReports = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const [reports, setReports] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [updatingId, setUpdatingId] = useState(null)

  const currentStatus = searchParams.get('status') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await api.getAllReports(currentPage, 20, currentStatus)
      setReports(res.data?.reports || [])
      setPagination({
        page: res.data?.page || 1,
        limit: res.data?.limit || 20,
        total: res.data?.total || 0,
        totalPages: res.data?.totalPages || 0,
      })
    } catch (err) {
      setError(err.message)
      setReports([])
    } finally {
      setLoading(false)
    }
  }, [currentPage, currentStatus])

  useEffect(() => {
    fetchReports()
  }, [fetchReports])

  const handleStatusChange = async (reportId, newStatus) => {
    if (!window.confirm(`Change report status to "${newStatus}"?`)) return

    try {
      setUpdatingId(reportId)
      await api.updateReportStatus(reportId, newStatus)
      fetchReports()
    } catch (err) {
      setError(err.message)
    } finally {
      setUpdatingId(null)
    }
  }

  const handlePageChange = (newPage) => {
    setSearchParams({ ...Object.fromEntries(searchParams), page: newPage.toString() })
  }

  const handleStatusFilterChange = (status) => {
    const params = Object.fromEntries(searchParams)
    if (status) {
      params.status = status
    } else {
      delete params.status
    }
    params.page = '1'
    setSearchParams(params)
  }

  if (loading) {
    return (
      <section className="bg-background text-foreground">
        <main className="max-w-7xl mx-auto py-12 px-6">
          <div className="flex items-center justify-center h-64">
            <p className="text-muted-foreground">Loading reports...</p>
          </div>
        </main>
      </section>
    )
  }

  return (
    <section className="bg-background text-foreground min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
      <main className="max-w-7xl mx-auto py-6 px-4 break-words">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold">Reports Management</h1>
          <div className="flex items-center gap-2">
            <label htmlFor="status-filter" className="text-sm text-muted-foreground">Filter:</label>
            <select
              id="status-filter"
              value={currentStatus}
              onChange={(e) => handleStatusFilterChange(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status ? status.charAt(0).toUpperCase() + status.slice(1) : 'All Statuses'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-destructive text-sm" role="alert">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-border bg-background overflow-hidden fade-in">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Type</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Description</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Location</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Reporter</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Votes</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {reports.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-muted-foreground">
                      No reports found
                    </td>
                  </tr>
                ) : (
                  reports.map((report) => (
                    <tr key={report.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 text-sm">
                        <span className="capitalize">{report.report_type?.replace('_', ' ')}</span>
                      </td>
                      <td className="px-4 py-3 text-sm max-w-xs truncate" title={report.description}>
                        {report.description}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {report.location_name}
                        {report.location_feature_type && (
                          <span className="ml-2 text-xs text-muted-foreground capitalize">
                            ({report.location_feature_type.replace('_', ' ')})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm">{report.reporter_name}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusColor(report.status)}`}>
                          {report.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {report.verification_counts && (
                          <>
                            <span className="text-green-600">✓ {report.verification_counts.verify_count}</span>
                            <span className="mx-2 text-red-600">✗ {report.verification_counts.dispute_count}</span>
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">
                        {formatDate(report.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        {report.status === 'pending' && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleStatusChange(report.id, 'verified')}
                              disabled={updatingId === report.id}
                              className="rounded-lg bg-green-100 px-3 py-1.5 text-sm font-medium text-green-800 hover:bg-green-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                              {updatingId === report.id ? '...' : 'Approve'}
                            </button>
                            <button
                              onClick={() => handleStatusChange(report.id, 'rejected')}
                              disabled={updatingId === report.id}
                              className="rounded-lg bg-red-100 px-3 py-1.5 text-sm font-medium text-red-800 hover:bg-red-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                              {updatingId === report.id ? '...' : 'Reject'}
                            </button>
                          </div>
                        )}
                        {report.status !== 'pending' && (
                          <span className="text-xs text-muted-foreground">No actions</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-border flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages} — {pagination.total} total
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={pagination.page <= 1}
                  className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <button
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={pagination.page >= pagination.totalPages}
                  className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </section>
  )
}

export default AdminReports