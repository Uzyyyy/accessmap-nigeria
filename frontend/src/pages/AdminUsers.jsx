import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import { MIN_REPORTS_FOR_VERIFIED, MIN_APPROVAL_RATE } from '../utils/constants.js'

const PAGE_SIZE = 20

// Postgres COUNT() values can arrive as strings
const num = (value) => Number(value) || 0

const buttonBase =
  'inline-flex min-h-[44px] items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 disabled:cursor-not-allowed'

const getRoleColor = (role) =>
  role === 'ADMIN'
    ? 'bg-purple-100 text-purple-800 border-purple-200'
    : 'bg-blue-100 text-blue-800 border-blue-200'

const getVerifiedColor = (isVerified) =>
  isVerified
    ? 'bg-green-100 text-green-800 border-green-200'
    : 'bg-gray-100 text-gray-800 border-gray-200'

const AdminUsers = () => {
  const { user: currentUser } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const currentPage = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1)

  const [users, setUsers] = useState([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState(null) // { type: 'success' | 'error', text }
  const [updatingId, setUpdatingId] = useState(null)

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteEmail, setDeleteEmail] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const emailInputRef = useRef(null)

  const fetchUsers = useCallback(
    async (quiet = false) => {
      try {
        if (!quiet) setLoading(true)
        setLoadError('')
        const res = await api.getUsers(currentPage, PAGE_SIZE)
        setUsers(res.data?.users || [])
        setPagination({
          page: res.data?.page || currentPage,
          total: res.data?.total || 0,
          totalPages: res.data?.totalPages || 0,
        })
      } catch (err) {
        setLoadError(err.message || 'Failed to load users')
        setUsers([])
      } finally {
        setLoading(false)
      }
    },
    [currentPage]
  )

  useEffect(() => {
    fetchUsers()
  }, [fetchUsers])

  // Delete dialog: focus the email box when it opens
  useEffect(() => {
    if (deleteTarget) emailInputRef.current?.focus()
  }, [deleteTarget])

  // Delete dialog: Escape closes it (unless a delete is running)
  useEffect(() => {
    if (!deleteTarget) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !deleting) setDeleteTarget(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [deleteTarget, deleting])

  const handlePageChange = (newPage) => {
    setSearchParams({ page: String(newPage) })
  }

  const handleVerifiedContributorChange = async (user, makeVerified) => {
    const question = makeVerified
      ? `Mark ${user.name} as a verified contributor?`
      : `Remove verified contributor status from ${user.name}?`
    if (!window.confirm(question)) return

    setNotice(null)
    setUpdatingId(user.id)
    try {
      await api.updateVerifiedContributor(user.id, makeVerified)
      setNotice({
        type: 'success',
        text: makeVerified
          ? `${user.name} is now a verified contributor.`
          : `Verified contributor status removed from ${user.name}.`,
      })
      await fetchUsers(true)
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not update the user.' })
    } finally {
      setUpdatingId(null)
    }
  }

  const openDeleteDialog = (user) => {
    setNotice(null)
    setDeleteError('')
    setDeleteEmail('')
    setDeleteTarget(user)
  }

  const closeDeleteDialog = () => {
    if (deleting) return
    setDeleteTarget(null)
  }

  const emailMatches =
    !!deleteTarget &&
    deleteEmail.trim().toLowerCase() === String(deleteTarget.email || '').toLowerCase()

  const handleDeleteConfirm = async (e) => {
    e.preventDefault()
    if (!deleteTarget || !emailMatches || deleting) return

    setDeleting(true)
    setDeleteError('')
    try {
      const res = await api.deleteUser(deleteTarget.id)
      if (res && res.success === false) {
        throw new Error(res.message || 'Failed to delete user')
      }

      const removed = deleteTarget
      setDeleteTarget(null)
      setNotice({ type: 'success', text: `Deleted ${removed.name} (${removed.email}).` })

      // If that was the last user on this page, go back one page
      if (users.length === 1 && currentPage > 1) {
        setSearchParams({ page: String(currentPage - 1) })
      } else {
        await fetchUsers(true)
      }
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete user')
    } finally {
      setDeleting(false)
    }
  }

  const renderActions = (user) => {
    const isCurrentAdmin = String(user.id) === String(currentUser?.id)
    if (isCurrentAdmin) {
      return <span className="text-xs text-muted-foreground">This is your account</span>
    }

    const submitted = num(user.reports_submitted)
    const approved = num(user.reports_approved)
    const rate = submitted > 0 ? approved / submitted : 0
    const isSuggested =
      submitted >= MIN_REPORTS_FOR_VERIFIED &&
      rate >= MIN_APPROVAL_RATE &&
      !user.is_verified_contributor

    return (
      <div className="flex flex-wrap items-center gap-2">
        {isSuggested && (
          <span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
            Suggested
          </span>
        )}
        {user.is_verified_contributor ? (
          <button
            type="button"
            onClick={() => handleVerifiedContributorChange(user, false)}
            disabled={updatingId === user.id}
            className={`${buttonBase} bg-red-100 text-red-800 hover:bg-red-200`}
          >
            {updatingId === user.id ? '...' : 'Remove verified'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleVerifiedContributorChange(user, true)}
            disabled={updatingId === user.id}
            className={`${buttonBase} bg-green-100 text-green-800 hover:bg-green-200`}
          >
            {updatingId === user.id ? '...' : 'Mark verified'}
          </button>
        )}
        <button
          type="button"
          onClick={() => openDeleteDialog(user)}
          className={`${buttonBase} border border-red-300 text-red-800 hover:bg-red-50`}
        >
          Delete
        </button>
      </div>
    )
  }

  const reportsSummary = (user) => {
    const submitted = num(user.reports_submitted)
    const approved = num(user.reports_approved)
    const rate = submitted > 0 ? `${Math.round((approved / submitted) * 100)}%` : '—'
    return `${submitted} submitted, ${approved} approved (${rate})`
  }

  if (loading) {
    return (
      <section className="bg-background text-foreground">
        <main className="max-w-7xl mx-auto py-12 px-6">
          <div className="flex items-center justify-center h-64">
            <p className="text-muted-foreground">Loading users...</p>
          </div>
        </main>
      </section>
    )
  }

  if (loadError) {
    return (
      <section className="bg-background text-foreground">
        <main className="max-w-7xl mx-auto py-12 px-6">
          <div role="alert" className="rounded-xl border border-red-200 p-6 text-center">
            <h2 className="text-xl font-bold text-red-800 mb-2">Failed to load users</h2>
            <p className="text-muted-foreground mb-4">{loadError}</p>
            <button
              type="button"
              onClick={() => fetchUsers()}
              className={`${buttonBase} bg-primary text-primary-foreground hover:bg-primary/90`}
            >
              Try again
            </button>
          </div>
        </main>
      </section>
    )
  }

  return (
    <section className="bg-background text-foreground min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
      <main className="max-w-7xl mx-auto py-6 px-4 break-words">
        <h1 className="text-3xl font-bold mb-6">Users Management</h1>

        {notice && (
          <div
            role={notice.type === 'error' ? 'alert' : 'status'}
            className={`fade-in mb-6 rounded-lg border p-4 text-sm ${
              notice.type === 'error'
                ? 'border-red-200 text-red-800'
                : 'border-green-300 bg-green-50 text-green-900'
            }`}
          >
            {notice.text}
          </div>
        )}

        {users.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">No users found</p>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block rounded-xl border border-border overflow-x-auto fade-in">
              <table className="w-full">
                <thead className="bg-muted/50">
                  <tr>
                    {['User', 'Role', 'Verified contributor', 'Reports', 'Ratings', 'Votes', 'Photos', 'Actions'].map(
                      (heading) => (
                        <th
                          key={heading}
                          scope="col"
                          className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider"
                        >
                          {heading}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 text-sm">
                        <p className="font-medium">{user.name}</p>
                        <p className="text-muted-foreground">{user.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getRoleColor(user.role)}`}
                        >
                          {user.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getVerifiedColor(user.is_verified_contributor)}`}
                        >
                          {user.is_verified_contributor ? 'Yes' : 'No'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">{reportsSummary(user)}</td>
                      <td className="px-4 py-3 text-sm text-center">{num(user.ratings_count)}</td>
                      <td className="px-4 py-3 text-sm text-center">
                        {num(user.verification_votes_count)}
                      </td>
                      <td className="px-4 py-3 text-sm text-center">
                        {num(user.location_photos_count)}
                      </td>
                      <td className="px-4 py-3">{renderActions(user)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Phone cards */}
            <ul className="md:hidden space-y-4 fade-in">
              {users.map((user) => (
                <li key={user.id} className="rounded-xl border border-border p-4">
                  <p className="font-medium">{user.name}</p>
                  <p className="text-sm text-muted-foreground mb-3">{user.email}</p>
                  <div className="flex flex-wrap gap-2 mb-3">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getRoleColor(user.role)}`}
                    >
                      {user.role}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getVerifiedColor(user.is_verified_contributor)}`}
                    >
                      Verified contributor: {user.is_verified_contributor ? 'Yes' : 'No'}
                    </span>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm mb-4">
                    <dt className="text-muted-foreground">Reports</dt>
                    <dd>{reportsSummary(user)}</dd>
                    <dt className="text-muted-foreground">Ratings</dt>
                    <dd>{num(user.ratings_count)}</dd>
                    <dt className="text-muted-foreground">Votes</dt>
                    <dd>{num(user.verification_votes_count)}</dd>
                    <dt className="text-muted-foreground">Photos</dt>
                    <dd>{num(user.location_photos_count)}</dd>
                  </dl>
                  {renderActions(user)}
                </li>
              ))}
            </ul>
          </>
        )}

        {pagination.totalPages > 1 && (
          <nav
            aria-label="Users pagination"
            className="mt-6 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm text-muted-foreground">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handlePageChange(pagination.page - 1)}
                disabled={pagination.page <= 1}
                className={`${buttonBase} border border-border hover:bg-muted`}
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={pagination.page >= pagination.totalPages}
                className={`${buttonBase} border border-border hover:bg-muted`}
              >
                Next
              </button>
            </div>
          </nav>
        )}
      </main>

      {/* Delete confirmation dialog */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[1100] flex items-end justify-center sm:items-center">
          <div className="absolute inset-0 bg-black/40 backdrop-fade" onClick={closeDeleteDialog} aria-hidden="true" />
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-user-title"
            onSubmit={handleDeleteConfirm}
            className="sheet-up relative w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-2xl border border-border bg-background p-6 shadow-2xl sm:rounded-2xl"
          >
            <h2 id="delete-user-title" className="text-xl font-bold mb-2">
              Delete this user?
            </h2>
            <p className="text-sm mb-4">
              <span className="font-medium">{deleteTarget.name}</span>
              <br />
              <span className="text-muted-foreground">{deleteTarget.email}</span>
            </p>

            {deleteTarget.role === 'ADMIN' && (
              <p
                role="note"
                className="mb-4 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900"
              >
                Warning: this is an admin account.
              </p>
            )}

            <p className="text-sm mb-2">This permanently deletes the account and its data:</p>
            <ul className="mb-4 list-disc pl-5 text-sm text-muted-foreground">
              <li>{num(deleteTarget.reports_submitted)} report(s)</li>
              <li>{num(deleteTarget.ratings_count)} rating(s)</li>
              <li>{num(deleteTarget.verification_votes_count)} verification vote(s)</li>
              <li>{num(deleteTarget.location_photos_count)} location photo(s)</li>
            </ul>
            <p className="text-sm mb-4">Locations they added stay on the map. This cannot be undone.</p>

            <label htmlFor="delete-user-email" className="block text-sm font-medium mb-1">
              Type <span className="font-mono">{deleteTarget.email}</span> to confirm
            </label>
            <input
              id="delete-user-email"
              ref={emailInputRef}
              type="text"
              autoComplete="off"
              value={deleteEmail}
              onChange={(e) => setDeleteEmail(e.target.value)}
              disabled={deleting}
              className="w-full rounded-md border border-border px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />

            {deleteError && (
              <p role="alert" className="mt-3 text-sm text-red-700">
                {deleteError}
              </p>
            )}

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={closeDeleteDialog}
                disabled={deleting}
                className={`${buttonBase} flex-1 border border-border hover:bg-muted`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!emailMatches || deleting}
                className={`${buttonBase} flex-1 bg-red-700 text-white hover:bg-red-800`}
              >
                {deleting ? 'Deleting...' : 'Delete user'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}

export default AdminUsers