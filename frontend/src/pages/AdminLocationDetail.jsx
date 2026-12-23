import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { MapContainer, TileLayer, Marker } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import api, { imageUrl } from '../services/api.js'
import { PhotoThumbnail } from '../components/PhotoGallery.jsx'
import PhotoLightbox from '../components/PhotoLightbox.jsx'

const markerIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
})

const buttonClass =
  'inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 disabled:cursor-not-allowed'

const formatDate = (value) => {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const AdminLocationDetail = () => {
  const { id } = useParams()
  const [location, setLocation] = useState(null)
  const [photos, setPhotos] = useState([])
  const [reports, setReports] = useState([])
  const [ratings, setRatings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)

  const [photoMessage, setPhotoMessage] = useState('')
  const [photoToDelete, setPhotoToDelete] = useState(null)
  const [lightboxIndex, setLightboxIndex] = useState(null)
  const [deletingPhoto, setDeletingPhoto] = useState(false)
  const [photoDeleteError, setPhotoDeleteError] = useState('')

  const fetchLocation = useCallback(async () => {
    setLoading(true)
    setError('')
    setNotFound(false)
    try {
      const res = await api.getAdminLocation(id)
      const d = res.data || {}
      if (!d.location) {
        setNotFound(true)
        setLocation(null)
        setPhotos([])
        setReports([])
        setRatings([])
        return
      }
      setLocation(d.location)
      setPhotos(Array.isArray(d.photos) ? d.photos : [])
      setReports(Array.isArray(d.reports) ? d.reports : [])
      setRatings(Array.isArray(d.ratings) ? d.ratings : [])
    } catch (err) {
      if (err.status === 404) {
        setNotFound(true)
      } else {
        setError(err.message || 'Failed to load location')
      }
      setLocation(null)
      setPhotos([])
      setReports([])
      setRatings([])
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (id) fetchLocation()
  }, [id, fetchLocation])

  useEffect(() => {
    if (!photoToDelete) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !deletingPhoto) setPhotoToDelete(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [photoToDelete, deletingPhoto])

  const openDeleteDialog = (photo) => {
    setPhotoMessage('')
    setPhotoDeleteError('')
    setPhotoToDelete(photo)
  }

  const closeDeleteDialog = () => {
    if (deletingPhoto) return
    setPhotoToDelete(null)
    setPhotoDeleteError('')
  }

  const handleDeletePhoto = async () => {
    if (!photoToDelete || deletingPhoto) return
    setDeletingPhoto(true)
    setPhotoDeleteError('')
    try {
      await api.deleteLocationImage(photoToDelete.id)
      setPhotos((prev) => prev.filter((photo) => photo.id !== photoToDelete.id))
      setPhotoToDelete(null)
      setPhotoMessage('Photo deleted successfully.')
    } catch (err) {
      setPhotoDeleteError(err.message || 'Failed to delete photo')
    } finally {
      setDeletingPhoto(false)
    }
  }

  if (loading) {
    return (
      <section className="bg-background text-foreground min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
        <main className="max-w-7xl mx-auto py-6 px-4 break-words">
          <div className="flex min-h-[50vh] items-center justify-center">
            <p className="text-muted-foreground">Loading location...</p>
          </div>
        </main>
      </section>
    )
  }

  if (notFound) {
    return (
      <section className="bg-background text-foreground min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
        <main className="max-w-7xl mx-auto py-6 px-4 break-words">
          <div className="py-12 text-center">
            <p className="text-muted-foreground text-lg">Location not found</p>
          </div>
        </main>
      </section>
    )
  }

  if (error || !location) {
    return (
      <section className="bg-background text-foreground min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
        <main className="max-w-7xl mx-auto py-6 px-4 break-words">
          <div role="alert" className="rounded-xl border border-red-200 p-6 text-center">
            <h2 className="text-xl font-bold text-red-800 mb-2">Failed to load location</h2>
            <p className="text-muted-foreground mb-4">{error || 'Location not found'}</p>
            <button type="button" onClick={fetchLocation} className={buttonClass}>
              Try again
            </button>
          </div>
        </main>
      </section>
    )
  }

  const latitude = Number(location.latitude)
  const longitude = Number(location.longitude)
  const hasCoordinates = !isNaN(latitude) && !isNaN(longitude)
  const averageRating = Number(location.average_rating) || 0
  const ratingCount = Number(location.rating_count) || 0
  const isCommunity = location.created_by != null || !!location.creator_name

  return (
    <section className="bg-background text-foreground min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
      <main className="max-w-7xl mx-auto py-6 px-4 break-words">
        <h1 className="mb-6 text-3xl font-bold">Location Details</h1>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="min-w-0">
            <h2 className="text-xl font-bold mb-3">Information</h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-border p-4 text-sm fade-in">
              <div className="min-w-0">
                <dt className="text-muted-foreground font-medium">Name</dt>
                <dd className="mt-1 break-words">{location.name}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground font-medium">Accessibility type</dt>
                <dd className="mt-1 break-words">{location.feature_type || '—'}</dd>
              </div>
              <div className="min-w-0 sm:col-span-2">
                <dt className="text-muted-foreground font-medium">Address</dt>
                <dd className="mt-1 break-words">{location.address || '—'}</dd>
              </div>
              <div className="min-w-0 sm:col-span-2">
                <dt className="text-muted-foreground font-medium">Description</dt>
                <dd className="mt-1 break-words">{location.description || '—'}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground font-medium">Latitude</dt>
                <dd className="mt-1 break-words">{location.latitude ?? '—'}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground font-medium">Longitude</dt>
                <dd className="mt-1 break-words">{location.longitude ?? '—'}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground font-medium">Verified</dt>
                <dd className="mt-1">{location.verified ? 'Yes' : 'No'}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground font-medium">Created at</dt>
                <dd className="mt-1">{formatDate(location.created_at)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground font-medium">Source</dt>
                <dd className="mt-1">{isCommunity ? 'Community submitted' : 'Seeded'}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground font-medium">Created by (user ID)</dt>
                <dd className="mt-1">{location.created_by ?? '—'}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground font-medium">Creator</dt>
                <dd className="mt-1 break-words">{location.creator_name || 'Seeded'}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground font-medium">Creator email</dt>
                <dd className="mt-1 break-words">{location.creator_email || '—'}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground font-medium">Average rating</dt>
                <dd className="mt-1">{averageRating.toFixed(1)} out of 5</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground font-medium">Ratings</dt>
                <dd className="mt-1">{ratingCount}</dd>
              </div>
            </dl>
          </div>

          <div className="min-w-0">
            <h2 className="text-xl font-bold mb-3">Map</h2>
            <div className="relative z-0 h-64 w-full overflow-hidden rounded-lg border border-border">
              {hasCoordinates ? (
                <MapContainer
                  center={[latitude, longitude]}
                  zoom={15}
                  style={{ height: '100%', width: '100%' }}
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <Marker position={[latitude, longitude]} icon={markerIcon} />
                </MapContainer>
              ) : (
                <div className="flex h-full items-center justify-center p-4 text-sm text-muted-foreground">
                  No coordinates available
                </div>
              )}
            </div>
          </div>
        </div>

        <section className="mt-8">
          <h2 className="text-xl font-bold mb-3">Photos</h2>
          {photoMessage && (
            <p role="status" className="mb-3 text-sm text-muted-foreground fade-in">
              {photoMessage}
            </p>
          )}
          {photos.length === 0 ? (
            <p className="text-sm text-muted-foreground">No photos yet</p>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 fade-in">
              {photos.map((photo, index) => (
                <li key={photo.id} className="min-w-0 rounded-lg border border-border p-3">
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(index)}
                    aria-label={`View photo: ${photo.alt_text || 'Location photo'}`}
                    className="h-16 w-16 min-h-[44px] min-w-[44px] overflow-hidden rounded-md border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-20 md:w-20"
                  >
                    <PhotoThumbnail
                      filename={photo.filename}
                      alt={photo.alt_text || 'Location photo'}
                      width={80}
                      height={80}
                      className="h-full w-full object-cover"
                    />
                  </button>
                  <p className="mt-2 break-words text-sm">{photo.alt_text || 'No alt text'}</p>
                  <p className="break-words text-xs text-muted-foreground">
                    Uploaded by {photo.uploader_name || 'Unknown'}
                    {photo.uploader_email ? ` (${photo.uploader_email})` : ''}
                  </p>
                  <p className="text-xs text-muted-foreground">{formatDate(photo.created_at)}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <a
                      href={imageUrl(photo.filename)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center text-sm font-medium text-primary underline underline-offset-2 hover:text-primary/80"
                    >
                      View full image
                    </a>
                    <button
                      type="button"
                      onClick={() => openDeleteDialog(photo)}
                      className={`${buttonClass} border-red-300 text-red-800 hover:bg-red-50`}
                    >
                      Delete photo
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-bold mb-3">Reports</h2>
          {reports.length === 0 ? (
            <p className="text-sm text-muted-foreground">No reports</p>
          ) : (
            <ul className="space-y-3 fade-in">
              {reports.map((report) => (
                <li key={report.id} className="min-w-0 rounded-lg border border-border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-medium break-words">{report.report_type || '—'}</p>
                    <span className="rounded-full border border-border px-2 py-0.5 text-xs font-medium capitalize">
                      {report.status || '—'}
                    </span>
                  </div>
                  {report.description && (
                    <p className="mt-1 break-words text-sm text-muted-foreground">
                      {report.description}
                    </p>
                  )}
                  <p className="mt-2 break-words text-xs">
                    Author: {report.author_name || 'Unknown'}
                    {report.author_email ? ` (${report.author_email})` : ''}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Votes: {Number(report.verification_counts?.verify_count) || 0} confirmed,{' '}
                    {Number(report.verification_counts?.dispute_count) || 0} disputed
                    {' · '}
                    {formatDate(report.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-bold mb-3">Ratings</h2>
          {ratings.length === 0 ? (
            <p className="text-sm text-muted-foreground">No ratings yet</p>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 fade-in">
              {ratings.map((rating) => (
                <li key={rating.id} className="min-w-0 rounded-lg border border-border p-4">
                  <p className="font-medium">★ {rating.rating} out of 5</p>
                  <p className="break-words text-sm text-muted-foreground">
                    {rating.comment || '—'}
                  </p>
                  <p className="mt-1 break-words text-xs text-muted-foreground">
                    By: {rating.user_name || 'Unknown'} · {formatDate(rating.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      {lightboxIndex !== null && photos[lightboxIndex] && (
        <PhotoLightbox
          photos={photos}
          startIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}

      {photoToDelete && (
        <div className="fixed inset-0 z-[1100] flex items-end justify-center sm:items-center">
          <div
            className="absolute inset-0 bg-black/40 backdrop-fade"
            onClick={closeDeleteDialog}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-photo-title"
            className="sheet-up relative w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-2xl border border-border bg-background p-6 shadow-2xl sm:rounded-2xl"
          >
            <h2 id="delete-photo-title" className="text-xl font-bold mb-2">
              Delete this photo?
            </h2>
            <p className="mb-4 break-words text-sm text-muted-foreground">
              {photoToDelete.alt_text || photoToDelete.filename}
            </p>
            {photoDeleteError && (
              <p role="alert" className="mb-3 text-sm text-red-700">
                {photoDeleteError}
              </p>
            )}
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={closeDeleteDialog}
                disabled={deletingPhoto}
                className={`${buttonClass} flex-1`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeletePhoto}
                disabled={deletingPhoto}
                className={`${buttonClass} flex-1 border-red-300 bg-red-700 text-white hover:bg-red-800`}
              >
                {deletingPhoto ? 'Deleting...' : 'Delete photo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default AdminLocationDetail
