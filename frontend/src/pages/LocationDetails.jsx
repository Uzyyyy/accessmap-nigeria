import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useAuth } from '../context/AuthContext'
import Button from '../components/Button.jsx'
import PhotoGallery from '../components/PhotoGallery.jsx'
import api from '../services/api.js'
import { useOnlineStatus } from '../hooks/useOnlineStatus.js'
import { RATING_LABELS, RATING_VALUES } from '../utils/ratingLabels.js'
import QueuedPhotoPreview from '../components/QueuedPhotoPreview.jsx'
import { useOfflineQueue } from '../hooks/useOfflineQueue.js'
import {
  addItem,
  createId,
  getQueueStatusLabel,
  isNetworkFailure,
  listItems,
} from '../utils/offlineQueue.js'

const markerIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
})

// Accepts either an array or an object like { reports: [...] }
const toArray = (value, key) => {
  if (Array.isArray(value)) return value
  if (value && Array.isArray(value[key])) return value[key]
  return []
}

const getCounts = (report) => {
  const c = report.verification_counts || {}
  return {
    verify: Number(c.verify_count ?? report.verify_count ?? 0),
    dispute: Number(c.dispute_count ?? report.dispute_count ?? 0),
  }
}

const smallButton =
  'flex-1 rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60'

const LocationDetails = () => {
  const { id } = useParams()
  const { isAuthenticated, loading: authLoading, user: currentUser } = useAuth()
  const navigate = useNavigate()
  const isOnline = useOnlineStatus()
  const { items: queuedItems } = useOfflineQueue()

  const [location, setLocation] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const [reports, setReports] = useState([])
  const [reportsLoading, setReportsLoading] = useState(false)
  const [reportsError, setReportsError] = useState('')
  // Per-report state: { [reportId]: { busy: boolean, message: string } }
  const [voteState, setVoteState] = useState({})

  const [ratings, setRatings] = useState([])
  const [ratingsError, setRatingsError] = useState('')
  const [ratingValue, setRatingValue] = useState('')
  const [comment, setComment] = useState('')
  const [ratingSubmitted, setRatingSubmitted] = useState(false)
  const [ratingBusy, setRatingBusy] = useState(false)
  const [ratingMessage, setRatingMessage] = useState('')
  const [ratingFailed, setRatingFailed] = useState(false)

  const [photos, setPhotos] = useState([])
  const [photosLoading, setPhotosLoading] = useState(false)
  const [photosError, setPhotosError] = useState('')
  const [photoUploading, setPhotoUploading] = useState(false)
  const [photoFile, setPhotoFile] = useState(null)
  const [photoAltText, setPhotoAltText] = useState('')
  const [photoMessage, setPhotoMessage] = useState('')
  const [deletingPhotoId, setDeletingPhotoId] = useState(null)

  const loadLocation = async (quiet = false) => {
    if (!quiet) setIsLoading(true)
    setError('')
    try {
      const data = await api.getLocationById(id)
      const loc = data.data.location
      if (!loc) {
        setError('Location not found')
      } else {
        setLocation(loc)
      }
    } catch (err) {
      if (!isOnline) {
        setError('This data is not available offline')
      } else {
        setError(err.message)
      }
    } finally {
      setIsLoading(false)
    }
  }

  const loadReports = async () => {
    setReportsLoading(true)
    setReportsError('')
    try {
      const data = await api.getReportsByLocation(Number(id))
      setReports(toArray(data.data, 'reports'))
    } catch (err) {
      if (!isOnline) {
        setReportsError('Community reports need an internet connection.')
      } else {
        setReportsError(err.message)
      }
      setReports([])
    } finally {
      setReportsLoading(false)
    }
  }

  const loadRatings = async () => {
    setRatingsError('')
    try {
      const data = await api.getRatingsByLocation(Number(id))
      setRatings(toArray(data.data, 'ratings'))
    } catch (err) {
      if (!isOnline) {
        setRatingsError('This data is not available offline')
      } else {
        setRatingsError(err.message)
      }
      setRatings([])
    }
  }

  const loadPhotos = async () => {
    setPhotosLoading(true)
    setPhotosError('')
    try {
      const data = await api.getLocationPhotos(Number(id))
      setPhotos(data || [])
    } catch (err) {
      if (!isOnline) {
        setPhotosError('This data is not available offline')
      } else {
        setPhotosError(err.message)
      }
      setPhotos([])
    } finally {
      setPhotosLoading(false)
    }
  }

  const handlePhotoChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setPhotoFile(e.target.files[0])
      setPhotoMessage('')
    }
  }

  const handleAltTextChange = (e) => {
    setPhotoAltText(e.target.value)
  }

  const queuePhoto = async (file, alt, requestId) => {
    if (!currentUser?.id) {
      throw new Error('You need to be logged in to save this on your device.')
    }
    await addItem({
      id: requestId,
      userId: currentUser.id,
      type: 'photo',
      payload: { location_id: Number(id), alt_text: alt },
      photos: [
        {
          blob: file.slice(0, file.size, file.type),
          name: file.name,
          alt_text: alt,
        },
      ],
    })
    setPhotoFile(null)
    setPhotoAltText('')
    setPhotoMessage(
      'Saved on this device. It will be sent automatically when you are back online.'
    )
  }

  const handleUploadPhoto = async (e) => {
    e.preventDefault()
    if (!photoFile) return
    if (!photoAltText.trim()) {
      setPhotoMessage('Alt text is required')
      return
    }
    const file = photoFile
    const alt = photoAltText.trim()
    const requestId = createId()
    setPhotoUploading(true)
    setPhotoMessage('')
    try {
      if (!isOnline) {
        await queuePhoto(file, alt, requestId)
        return
      }
      try {
        await api.uploadLocationImage(Number(id), file, alt, requestId)
      } catch (err) {
        if (isNetworkFailure(err)) {
          await queuePhoto(file, alt, requestId)
          return
        }
        throw err
      }
      setPhotos([])
      setPhotoFile(null)
      setPhotoAltText('')
      setPhotoMessage('Image uploaded successfully.')
      await loadPhotos()
      await loadLocation(true)
    } catch (err) {
      setPhotoMessage(err.message || 'Failed to upload image')
    } finally {
      setPhotoUploading(false)
    }
  }

  const handleDeletePhoto = async (imageId) => {
    if (!window.confirm('Delete this image?')) return
    setDeletingPhotoId(imageId)
    try {
      await api.deleteLocationImage(imageId)
      setPhotos((prev) => prev.filter((p) => p.id !== imageId))
    } catch (err) {
      setPhotoMessage(err.message)
    } finally {
      setDeletingPhotoId(null)
    }
  }

  useEffect(() => {
    loadLocation()
  }, [id])

  useEffect(() => {
    loadPhotos()
  }, [id])

  useEffect(() => {
    loadRatings()
  }, [id])

  // Reports need a login on the backend, so wait for auth, then load
  useEffect(() => {
    if (authLoading) return
    if (!isAuthenticated) {
      setReports([])
      return
    }
    loadReports()
  }, [id, isAuthenticated, authLoading])

  const setReportState = (reportId, patch) => {
    setVoteState((prev) => ({
      ...prev,
      [reportId]: { busy: false, message: '', ...prev[reportId], ...patch },
    }))
  }

  const queueVote = async (reportId, kind) => {
    if (!currentUser?.id) {
      throw new Error('You need to be logged in to save this on your device.')
    }
    const existing = await listItems(currentUser.id)
    const duplicate = existing.some(
      (item) => item.type === 'vote' && Number(item.payload.report_id) === Number(reportId)
    )
    if (duplicate) {
      throw new Error('You already have a vote waiting to sync for this report.')
    }
    await addItem({
      userId: currentUser.id,
      type: 'vote',
      payload: {
        report_id: Number(reportId),
        action: kind === 'dispute' ? 'dispute' : 'verify',
        location_id: Number(id),
      },
    })
  }

  const handleVote = async (reportId, kind) => {
    setReportState(reportId, { busy: true, message: '' })
    const queuedMessage =
      'Saved on this device. It will be sent automatically when you are back online.'
    try {
      if (!isOnline) {
        await queueVote(reportId, kind)
        setReportState(reportId, { busy: false, message: queuedMessage })
        return
      }
      try {
        const result =
          kind === 'verify'
            ? await api.verifyReport(reportId)
            : await api.disputeReport(reportId)

        const counts = result?.data?.verification_counts
        const status = result?.data?.report_status

        if (counts) {
          setReports((prev) =>
            prev.map((r) =>
              r.id === reportId
                ? { ...r, verification_counts: counts, status: status || r.status }
                : r
            )
          )
        } else {
          await loadReports()
        }
        setReportState(reportId, {
          busy: false,
          message: kind === 'verify' ? 'Thanks, your confirmation was recorded.' : 'Thanks, your dispute was recorded.',
        })
      } catch (err) {
        if (isNetworkFailure(err)) {
          await queueVote(reportId, kind)
          setReportState(reportId, { busy: false, message: queuedMessage })
        } else {
          // The backend sends "You have already voted on this report" for duplicates
          setReportState(reportId, { busy: false, message: err.message })
        }
      }
    } catch (err) {
      setReportState(reportId, {
        busy: false,
        message: err.message || 'Could not save vote on this device.',
      })
    }
  }

  const queueRating = async (requestId, rateValue, commentValue) => {
    if (!currentUser?.id) {
      throw new Error('You need to be logged in to save this on your device.')
    }
    const existing = await listItems(currentUser.id)
    const duplicate = existing.some(
      (item) => item.type === 'rating' && Number(item.payload.location_id) === Number(id)
    )
    if (duplicate) {
      throw new Error('You already have a rating waiting to sync for this location.')
    }
    await addItem({
      id: requestId,
      userId: currentUser.id,
      type: 'rating',
      payload: {
        location_id: Number(id),
        rating: rateValue,
        ...(commentValue ? { comment: commentValue } : {}),
      },
    })
    setRatingValue('')
    setComment('')
    setRatingSubmitted(false)
    setRatingFailed(false)
    setRatingMessage(
      'Saved on this device. It will be sent automatically when you are back online.'
    )
  }

  const handleRate = async (e) => {
    e.preventDefault()
    setRatingSubmitted(true)
    setRatingMessage('')
    setRatingFailed(false)

    if (!ratingValue) return

    const rateValue = Number(ratingValue)
    const commentValue = comment.trim() || undefined
    const requestId = createId()

    setRatingBusy(true)
    try {
      if (!isOnline) {
        await queueRating(requestId, rateValue, commentValue)
        return
      }
      try {
        await api.createRating(Number(id), rateValue, commentValue, requestId)
      } catch (err) {
        if (isNetworkFailure(err)) {
          await queueRating(requestId, rateValue, commentValue)
          return
        }
        throw err
      }
      setRatingMessage('Thank you, your rating was submitted.')
      setRatingValue('')
      setComment('')
      setRatingSubmitted(false)
      await loadRatings()
      await loadLocation(true)
    } catch (err) {
      setRatingFailed(true)
      setRatingMessage(err.message)
    } finally {
      setRatingBusy(false)
    }
  }

  if (isLoading) {
    return (
      <main className="max-w-7xl mx-auto py-12 px-6 min-h-[60vh]">
        <p>Loading location...</p>
      </main>
    )
  }

  if (error || !location) {
    return (
      <main className="max-w-7xl mx-auto py-12 px-6">
        <div className="rounded-md border border-red-200 p-6 text-red-800">
          {error || 'Location not found'}
        </div>
        <Button onClick={() => navigate('/map')} className="mt-4 px-4 py-2">
          Back to Map
        </Button>
      </main>
    )
  }

  const latitude = Number(location.latitude)
  const longitude = Number(location.longitude)
  const hasCoordinates = !isNaN(latitude) && !isNaN(longitude)
  const locationRating =
    location.average_rating != null ? Number(location.average_rating) : null

  const ratingValues = RATING_VALUES

  const queuedReports = queuedItems.filter(
    (item) => item.type === 'report' && Number(item.payload.location_id) === Number(id)
  )
  const queuedVotes = queuedItems.filter(
    (item) => item.type === 'vote' && Number(item.payload.location_id) === Number(id)
  )
  const queuedRatings = queuedItems.filter(
    (item) => item.type === 'rating' && Number(item.payload.location_id) === Number(id)
  )
  const queuedPhotos = queuedItems.filter(
    (item) => item.type === 'photo' && Number(item.payload.location_id) === Number(id)
  )

  return (
    <main className="max-w-7xl mx-auto px-6 py-6 break-words min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{location.name}</h1>
          <p className="text-muted-foreground mt-1">{location.address || 'Lagos, Nigeria'}</p>
        </div>

        {isAuthenticated ? (
          <Button variant="link" onClick={() => navigate('/report')}>
            Report an Issue
          </Button>
        ) : (
          <Button variant="link" onClick={() => navigate('/login')}>
            Login to Report
          </Button>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-6 fade-in">
        <div>
          <h2 className="text-xl font-semibold mb-2">Accessibility Type</h2>
          <p className="text-lg font-medium">{location.feature_type}</p>
        </div>

        {location.verified !== undefined && (
          <div>
            <h2 className="text-xl font-semibold mb-2">Verification Status</h2>
            <p className={location.verified ? 'text-primary font-medium' : 'text-muted-foreground'}>
              {location.verified ? 'Verified' : 'Unverified'}
            </p>
          </div>
        )}

        {locationRating !== null && !isNaN(locationRating) && (
          <div>
            <h2 className="text-xl font-semibold mb-2">Average Rating</h2>
            <div className="h-2 rounded-full bg-border overflow-hidden">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${locationRating * 20}%` }}
              />
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              {locationRating.toFixed(1)} out of 5 ({location.total_ratings ?? ratings.length} ratings)
            </p>
          </div>
        )}

        {location.description && (
          <div>
            <h2 className="text-xl font-semibold mb-2">Description</h2>
            <p className="text-muted-foreground">{location.description}</p>
          </div>
        )}
      </div>

      {/* Community reports */}
      <section className="mt-10 border-t border-border pt-6">
        <h2 className="text-xl font-semibold mb-3">Community reports</h2>

        {(queuedReports.length > 0 || queuedVotes.length > 0) && (
          <ul className="space-y-2 mb-4">
            {queuedReports.map((item) => (
              <li
                key={item.id}
                className="rounded-md border border-dashed border-border p-3 text-sm"
              >
                <span className="font-medium">
                  Report: {item.payload.description || 'Issue report'}
                </span>{' '}
                <span className="text-muted-foreground">
                  — {getQueueStatusLabel(item)}
                </span>
              </li>
            ))}
            {queuedVotes.map((item) => (
              <li
                key={item.id}
                className="rounded-md border border-dashed border-border p-3 text-sm"
              >
                <span className="font-medium">
                  {item.payload.action === 'dispute' ? 'Dispute' : 'Confirmation'} for report #
                  {item.payload.report_id}
                </span>{' '}
                <span className="text-muted-foreground">
                  — {getQueueStatusLabel(item)}
                </span>
              </li>
            ))}
          </ul>
        )}

        {!isAuthenticated ? (
          <p className="text-sm text-muted-foreground">
            <Link to="/login" className="underline underline-offset-2 hover:text-primary">
              Log in
            </Link>{' '}
            to see, confirm or dispute community reports.
          </p>
        ) : reportsLoading ? (
          <p className="text-sm text-muted-foreground">Loading community reports...</p>
        ) : reportsError ? (
          <p className="text-sm text-red-700">
            {reportsError === 'Community reports need an internet connection.'
              ? reportsError
              : `Could not load reports: ${reportsError}`}
          </p>
        ) : reports.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No community reports for this location yet.{' '}
            <Link to="/report" className="underline underline-offset-2 hover:text-primary">
              Add a report
            </Link>
          </p>
        ) : (
          <ul className="space-y-4 fade-in">
            {reports.map((report) => {
              const counts = getCounts(report)
              const status = report.status || 'pending'
              const state = voteState[report.id] || { busy: false, message: '' }
              const isVerifiedContributor = report.reporter_verified_contributor

              return (
                <li key={report.id} className="rounded-md border border-border p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-medium">{report.report_type}</p>
                      {report.description && (
                        <p className="text-sm text-muted-foreground mt-1">{report.description}</p>
                      )}
                      <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                        {report.reporter_name && (
                          <>
                            <span>by {report.reporter_name}</span>
                            {isVerifiedContributor && (
                              <span className="inline-flex items-center rounded bg-primary/10 text-primary px-2 py-0.5 text-xs font-medium">
                                Verified contributor
                              </span>
                            )}
                          </>
                        )}
                        {report.created_at && (
                          <span>{new Date(report.created_at).toLocaleDateString()}</span>
                        )}
                      </div>
                    </div>
                    <div className="text-right text-sm shrink-0">
                      <p className="font-medium capitalize">Status: {status}</p>
                      <p className="text-muted-foreground">
                        {counts.verify} confirmed, {counts.dispute} disputed
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleVote(report.id, 'verify')}
                      disabled={state.busy}
                      className={smallButton}
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVote(report.id, 'dispute')}
                      disabled={state.busy}
                      className={smallButton}
                    >
                      Dispute
                    </button>
                  </div>

                  {state.message && (
                    <p role="status" className="text-sm text-muted-foreground mt-2">
                      {state.message}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Ratings */}
      <section className="mt-10 border-t border-border pt-6">
        <h2 className="text-xl font-semibold mb-3">Ratings</h2>

        {ratingsError && (
          <p className="text-sm text-red-700 mb-3">Could not load ratings: {ratingsError}</p>
        )}

        {ratings.length > 0 ? (
          <ul className="space-y-3 mb-6 fade-in">
            {ratings.map((r, index) => (
              <li key={r.id ?? index} className="text-sm">
               <span className="font-medium">{r.rating} out of 5, {RATING_LABELS[r.rating]}</span>
{r.user_name && (
  <span className="text-muted-foreground"> by {r.user_name}</span>
)}
                {r.created_at && (
                  <span className="text-xs text-muted-foreground ml-2">
                    {new Date(r.created_at).toLocaleDateString()}
                  </span>
                )}
                {r.comment && <p className="text-muted-foreground mt-1">{r.comment}</p>}
              </li>
            ))}
          </ul>
        ) : (
          !ratingsError && (
            <p className="text-sm text-muted-foreground mb-6">No ratings yet.</p>
          )
        )}

        {queuedRatings.length > 0 && (
          <ul className="space-y-2 mb-6">
            {queuedRatings.map((item) => (
              <li
                key={item.id}
                className="rounded-md border border-dashed border-border p-3 text-sm"
              >
                <span className="font-medium">
                  Your rating: {item.payload.rating} out of 5
                </span>{' '}
                <span className="text-muted-foreground">
                  — {getQueueStatusLabel(item)}
                </span>
                {item.payload.comment && (
                  <p className="text-muted-foreground mt-1">{item.payload.comment}</p>
                )}
              </li>
            ))}
          </ul>
        )}

        {isAuthenticated ? (
          <form onSubmit={handleRate} noValidate className="max-w-md space-y-4">
            <fieldset>
              <legend className="text-sm font-medium mb-2">Your rating</legend>
              <div className="flex gap-4">
                {ratingValues.map((n) => (
                  <label key={n} className="flex items-center gap-1 text-sm">
                    <input
                      type="radio"
                      name="rating"
                      value={n}
                      checked={ratingValue === String(n)}
                      onChange={(e) => setRatingValue(e.target.value)}
                    />
                    <span className="font-medium">{n}</span>
                    <span className="text-muted-foreground">{RATING_LABELS[n]}</span>
                  </label>
                ))}
              </div>
              {ratingSubmitted && !ratingValue && (
                <p className="text-sm text-red-700 mt-1">Choose a rating from 1 to 5</p>
              )}
            </fieldset>

            <div>
              <label htmlFor="comment" className="block text-sm font-medium mb-1">
                Comment (optional)
              </label>
              <textarea
                id="comment"
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="block w-full rounded-md border border-border px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={ratingBusy}
              className="rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {ratingBusy ? 'Submitting...' : 'Submit rating'}
            </button>

            {ratingMessage && (
              <p
                role={ratingFailed ? 'alert' : 'status'}
                className={`text-sm ${ratingFailed ? 'text-red-700' : 'text-muted-foreground'}`}
              >
                {ratingMessage}
              </p>
            )}
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">
            <Link to="/login" className="underline underline-offset-2 hover:text-primary">
              Log in
            </Link>{' '}
            to rate this location.
          </p>
        )}
      </section>

      {/* Photos */}
      <section className="mt-10 border-t border-border pt-6">
        {photosError && (
          <p className="text-sm text-red-700 mb-3">Could not load photos: {photosError}</p>
        )}

        <div className="mb-6">
          <PhotoGallery
            photos={photos}
            onDelete={handleDeletePhoto}
            canDelete={(photo) =>
              isAuthenticated &&
              currentUser &&
              (photo.user_id === currentUser.id || currentUser.role === 'ADMIN')
            }
          />
        </div>

        {queuedPhotos.length > 0 && (
          <div className="mb-6">
            <h3 className="text-sm font-medium mb-2">Saved on this device</h3>
            <ul className="space-y-3">
              {queuedPhotos.map((item) => {
                const photo = item.photos?.[0]
                const label = item.payload.alt_text || photo?.alt_text || 'Location photo'
                return (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 rounded-md border border-dashed border-border p-3"
                  >
                    {photo?.blob && (
                      <QueuedPhotoPreview
                        blob={photo.blob}
                        alt={label}
                        className="h-16 w-16 shrink-0 rounded object-cover"
                      />
                    )}
                    <div className="min-w-0 text-sm">
                      <p className="font-medium break-words">{label}</p>
                      <p className="text-muted-foreground">{getQueueStatusLabel(item)}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {isAuthenticated ? (
          <form onSubmit={handleUploadPhoto} noValidate className="space-y-4 max-w-md">
            <div>
              <label htmlFor="photoUpload" className="block text-sm font-medium mb-2">
                Upload a photo
              </label>
              <input
                id="photoUpload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                disabled={photoUploading}
                className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
              />
            </div>
            <div>
              <label htmlFor="photoAltText" className="block text-sm font-medium mb-1">
                Description (alt text)
              </label>
              <input
                id="photoAltText"
                type="text"
                value={photoAltText}
                onChange={handleAltTextChange}
                placeholder="Brief description of the image"
                disabled={photoUploading}
                className="w-full rounded-md border border-border px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
            {photoFile && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span>{photoFile.name}</span>
                <button
                  type="button"
                  onClick={() => setPhotoFile(null)}
                  className="underline hover:text-red-600"
                >
                  Remove
                </button>
              </div>
            )}
            {photoMessage && (
              <p
                role={photoMessage.includes('successfully') ? 'status' : 'alert'}
                className={`text-sm ${photoMessage.includes('successfully') ? 'text-muted-foreground' : 'text-red-700'}`}
              >
                {photoMessage}
              </p>
            )}
            <button
              type="submit"
              disabled={!photoFile || !photoAltText.trim() || photoUploading}
              className="w-full rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {photoUploading ? 'Uploading...' : 'Upload Photo'}
            </button>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">
            <Link to="/login" className="underline underline-offset-2 hover:text-primary">
              Log in
            </Link>{' '}
            to upload photos.
          </p>
        )}
      </section>

      {hasCoordinates && (
        <section className="mt-10 border-t border-border pt-6">
          <h2 className="text-xl font-semibold mb-2">Location</h2>
          <p className="text-sm text-muted-foreground mb-4">
            Latitude: <span className="font-mono text-primary">{latitude}</span>
            {'  '}
            Longitude: <span className="font-mono text-primary">{longitude}</span>
          </p>

          <MapContainer
            center={[latitude, longitude]}
            zoom={15}
            style={{ height: '58dvh', width: '100%' }}
            className="rounded-lg border border-border sm:h-[300px]"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Marker position={[latitude, longitude]} icon={markerIcon}>
              <Popup>
                <div className="text-sm">
                  <h3 className="font-medium">{location.name}</h3>
                  <p className="text-xs">{location.feature_type}</p>
                </div>
              </Popup>
            </Marker>
          </MapContainer>
        </section>
      )}

      <Button onClick={() => navigate('/map')} className="w-full mt-8 px-4 py-2">
        Back to Map
      </Button>
    </main>
  )
}

export default LocationDetails