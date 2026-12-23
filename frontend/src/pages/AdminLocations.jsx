import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'
import { featureTypes } from '../utils/featureTypes.js'

const LIMIT = 20

const controlClass =
  'min-h-[44px] rounded-lg border border-border bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'
const buttonClass =
  'inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 disabled:cursor-not-allowed'

const isCommunity = (loc) =>
  loc.created_by != null || loc.creator_name != null || loc.creator != null

const creatorName = (loc) => loc.creator_name ?? loc.creator?.name ?? null

const ratingText = (loc) => {
  const avg = loc.average_rating
  const count = loc.rating_count ?? loc.total_ratings
  if (avg == null || avg === '' || isNaN(Number(avg))) return 'No ratings'
  return `${Number(avg).toFixed(1)} (${count ?? 0})`
}

const countText = (value) => (value == null ? '—' : value)

const AdminLocations = () => {
  const [locations, setLocations] = useState([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [featureType, setFeatureType] = useState('')
  const [verified, setVerified] = useState('')
  const [source, setSource] = useState('')

  const requestId = useRef(0)

  // Wait until typing pauses before searching, and go back to page 1
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  const fetchLocations = useCallback(async () => {
    const thisRequest = ++requestId.current
    setLoading(true)
    setError('')
    try {
      // Only send filters that have a value
      const params = { page, limit: LIMIT }
      if (search) params.search = search
      if (featureType) params.feature_type = featureType
      if (verified) params.verified = verified
      if (source) params.source = source

      const res = await api.getAllLocations(params)
      if (thisRequest !== requestId.current) return // a newer request replaced this one

      const d = res.data || {}
      const list = d.locations || d.items || []
      const totalCount = Number(d.total ?? d.pagination?.total ?? list.length)
      setLocations(list)
      setTotal(totalCount)
      setTotalPages(
        Number(d.totalPages ?? d.pagination?.totalPages ?? Math.max(1, Math.ceil(totalCount / LIMIT)))
      )
    } catch (err) {
      if (thisRequest !== requestId.current) return
      setError(err.message || 'Failed to load locations')
      setLocations([])
    } finally {
      if (thisRequest === requestId.current) setLoading(false)
    }
  }, [page, search, featureType, verified, source])

  useEffect(() => {
    fetchLocations()
  }, [fetchLocations])

  const changeFilter = (setter) => (e) => {
    setter(e.target.value)
    setPage(1)
  }

  const handleReset = () => {
    setSearchInput('')
    setSearch('')
    setFeatureType('')
    setVerified('')
    setSource('')
    setPage(1)
  }

  const pagination = totalPages > 1 && (
    <nav aria-label="Location pagination" className="flex flex-wrap items-center justify-between gap-3 my-6">
      <p className="text-sm text-muted-foreground">
        Page {page} of {totalPages}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page <= 1 || loading}
          className={buttonClass}
        >
          Previous
        </button>
        <button
          type="button"
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          disabled={page >= totalPages || loading}
          className={buttonClass}
        >
          Next
        </button>
      </div>
    </nav>
  )

  return (
    <section className="bg-background text-foreground min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
      <main className="max-w-7xl mx-auto py-6 px-4 break-words">
        <h1 className="text-3xl font-bold mb-6">Locations</h1>

        {/* The filters stay on screen while results load, so typing is never interrupted */}
        <div className="grid gap-3 mb-4 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto_auto]">
          <div>
            <label htmlFor="loc-search" className="sr-only">
              Search locations
            </label>
            <input
              id="loc-search"
              type="text"
              placeholder="Search by name or address..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className={`${controlClass} w-full`}
            />
          </div>

          <div>
            <label htmlFor="loc-type" className="sr-only">
              Accessibility type
            </label>
            <select id="loc-type" value={featureType} onChange={changeFilter(setFeatureType)} className={`${controlClass} w-full`}>
              <option value="">All types</option>
              {Object.entries(featureTypes).map(([key, type]) => (
                <option key={key} value={key}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="loc-source" className="sr-only">
              Source
            </label>
            <select id="loc-source" value={source} onChange={changeFilter(setSource)} className={`${controlClass} w-full`}>
              <option value="">All sources</option>
              <option value="seeded">Seeded</option>
              <option value="community">Community submitted</option>
            </select>
          </div>

          <div>
            <label htmlFor="loc-verified" className="sr-only">
              Verification
            </label>
            <select id="loc-verified" value={verified} onChange={changeFilter(setVerified)} className={`${controlClass} w-full`}>
              <option value="">All verification</option>
              <option value="true">Verified</option>
              <option value="false">Not verified</option>
            </select>
          </div>

          <button type="button" onClick={handleReset} className={buttonClass}>
            Reset
          </button>
        </div>

        <p role="status" className="text-sm text-muted-foreground mb-4">
          {loading ? 'Loading locations...' : `${total} location${total === 1 ? '' : 's'} found`}
        </p>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 p-6 text-center">
            <h2 className="text-lg font-bold text-red-800 mb-2">Failed to load locations</h2>
            <p className="text-muted-foreground mb-4">{error}</p>
            <button type="button" onClick={fetchLocations} className={buttonClass}>
              Try again
            </button>
          </div>
        )}

        {!error && !loading && locations.length === 0 && (
          <p className="py-12 text-center text-muted-foreground">No locations match these filters.</p>
        )}

        {!error && locations.length > 0 && (
          <div className={`fade-in ${loading ? 'opacity-60' : ''}`}>
            {/* Desktop table */}
            <div className="hidden md:block rounded-xl border border-border overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/50">
                  <tr>
                    {['Name', 'Type', 'Source', 'Verified', 'Rating', 'Photos', 'Reports', ''].map((heading, index) => (
                      <th
                        key={index}
                        scope="col"
                        className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider"
                      >
                        {heading || <span className="sr-only">View</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {locations.map((loc) => (
                    <tr key={loc.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 text-sm">
                        <p className="font-medium">{loc.name}</p>
                        <p className="text-muted-foreground line-clamp-1">{loc.address || '—'}</p>
                      </td>
                      <td className="px-4 py-3 text-sm">{loc.feature_type}</td>
                      <td className="px-4 py-3 text-sm">
                        {isCommunity(loc) ? 'Community submitted' : 'Seeded'}
                        {creatorName(loc) && (
                          <span className="block text-xs text-muted-foreground">{creatorName(loc)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm">{loc.verified ? 'Verified' : 'Not verified'}</td>
                      <td className="px-4 py-3 text-sm">{ratingText(loc)}</td>
                      <td className="px-4 py-3 text-sm text-center">
                        {countText(loc.photo_count ?? loc.photos_count)}
                      </td>
                      <td className="px-4 py-3 text-sm text-center">
                        {countText(loc.report_count ?? loc.reports_count)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/admin/locations/${loc.id}`}
                          className="inline-flex min-h-[44px] items-center px-2 text-sm underline underline-offset-2 hover:text-primary"
                        >
                          View
                          <span className="sr-only"> {loc.name}</span>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Phone cards */}
            <ul className="md:hidden space-y-4">
              {locations.map((loc) => (
                <li key={loc.id} className="rounded-xl border border-border p-4">
                  <p className="font-medium">{loc.name}</p>
                  <p className="text-sm text-muted-foreground mb-3">{loc.address || '—'}</p>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm mb-3">
                    <dt className="text-muted-foreground">Type</dt>
                    <dd>{loc.feature_type}</dd>
                    <dt className="text-muted-foreground">Source</dt>
                    <dd>{isCommunity(loc) ? 'Community submitted' : 'Seeded'}</dd>
                    <dt className="text-muted-foreground">Verified</dt>
                    <dd>{loc.verified ? 'Verified' : 'Not verified'}</dd>
                    <dt className="text-muted-foreground">Rating</dt>
                    <dd>{ratingText(loc)}</dd>
                    <dt className="text-muted-foreground">Photos</dt>
                    <dd>{countText(loc.photo_count ?? loc.photos_count)}</dd>
                    <dt className="text-muted-foreground">Reports</dt>
                    <dd>{countText(loc.report_count ?? loc.reports_count)}</dd>
                  </dl>
                  <Link
                    to={`/admin/locations/${loc.id}`}
                    className="inline-flex min-h-[44px] items-center text-sm font-medium underline underline-offset-2 hover:text-primary"
                  >
                    View details
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {pagination}
      </main>
    </section>
  )
}

export default AdminLocations