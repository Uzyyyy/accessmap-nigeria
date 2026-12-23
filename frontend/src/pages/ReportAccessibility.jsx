import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useAuth } from '../context/AuthContext'
import api from '../services/api.js'
import PhotoImage from '../components/PhotoImage.jsx'
import LoadingSpinner from '../components/LoadingSpinner.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import { featureTypes } from '../utils/featureTypes.js'
import { useOnlineStatus } from '../hooks/useOnlineStatus.js'
import {
  addItem,
  createId,
  isNetworkFailure,
  listItems,
} from '../utils/offlineQueue.js'

const lagosCenter = [6.5244, 3.3792]

const markerIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  shadowSize: [41, 41],
})

// Distance in km between two coordinates (used for "nearest location")
const distanceKm = (lat1, lng1, lat2, lng2) => {
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// Moves the map when the selected location changes
const FlyTo = ({ position }) => {
  const map = useMap()
  const lat = position ? position[0] : null
  const lng = position ? position[1] : null

  useEffect(() => {
    if (lat !== null && lng !== null) {
      map.flyTo([lat, lng], 15)
    }
  }, [lat, lng, map])

  return null
}

const fieldClass =
  'block w-full rounded-md border border-border px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'

const ReportAccessibility = () => {
  const { isAuthenticated, loading, user } = useAuth()
  const isOnline = useOnlineStatus()
  const [searchParams] = useSearchParams()
  const presetLocationId = searchParams.get('location_id')
  const presetApplied = useRef(false)

  const [accessibilityType, setAccessibilityType] = useState('')
  const [locationId, setLocationId] = useState('')
  const [description, setDescription] = useState('')
  const [locations, setLocations] = useState([])
  const [categoryImages, setCategoryImages] = useState({})

  const [submitted, setSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [queuedMessage, setQueuedMessage] = useState('')
  const [serverError, setServerError] = useState('')
  const [geoMessage, setGeoMessage] = useState('')

  // Locations are required; category images are optional and must never block the page
  useEffect(() => {
    const loadData = async () => {
      try {
        const locsRes = await api.getLocations({ page: 1, limit: 100 })
        setLocations(locsRes.data.locations || [])
      } catch (err) {
        if (!isOnline) {
          setServerError('This data is not available offline')
        } else {
          setServerError('Could not load locations. Is the backend running?')
        }
      }

      try {
        const catRes = await api.getCategoryImages()
        const catMap = {}
        catRes.data?.images?.forEach((img) => {
          catMap[img.feature_type] = img
        })
        setCategoryImages(catMap)
      } catch (err) {
        // Category images are optional
      }
    }
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Arriving from the map ("Add to this existing location"): preselect it once
  useEffect(() => {
    if (presetApplied.current || !presetLocationId || locations.length === 0) return
    const loc = locations.find((l) => String(l.id) === presetLocationId)
    if (loc) {
      setAccessibilityType(loc.feature_type)
      setLocationId(String(loc.id))
    }
    presetApplied.current = true
  }, [presetLocationId, locations])

  // Only locations of the chosen type, with valid coordinates
  const visibleLocations = locations.filter(
    (loc) =>
      loc.feature_type === accessibilityType &&
      !isNaN(Number(loc.latitude)) &&
      !isNaN(Number(loc.longitude))
  )

  const selectedLocation = visibleLocations.find((loc) => String(loc.id) === locationId)
  const selectedPosition = selectedLocation
    ? [Number(selectedLocation.latitude), Number(selectedLocation.longitude)]
    : null

  // Validation (errors only display after the first submit attempt)
  const errors = {}
  if (!accessibilityType) errors.type = 'Choose an accessibility type'
  if (!locationId) errors.location = 'Choose a location'
  if (!description.trim()) errors.description = 'Enter a description'
  else if (description.length > 1000)
    errors.description = 'Description must be 1000 characters or fewer'

  // One place that changes the type, so a location of another type is never left selected
  const changeType = (value) => {
    if (value === accessibilityType) return
    setAccessibilityType(value)
    setLocationId('')
    setGeoMessage('')
  }

  const handleUseCurrentLocation = () => {
    setGeoMessage('')

    if (!accessibilityType) {
      setGeoMessage('Choose an accessibility type first.')
      return
    }
    if (!navigator.geolocation) {
      setGeoMessage('Your browser does not support location.')
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords
        let nearest = null
        let nearestKm = Infinity

        visibleLocations.forEach((loc) => {
          const km = distanceKm(latitude, longitude, Number(loc.latitude), Number(loc.longitude))
          if (km < nearestKm) {
            nearest = loc
            nearestKm = km
          }
        })

        if (!nearest || nearestKm > 5) {
          setGeoMessage('No listed location of this type within 5 km of you.')
          return
        }

        setLocationId(String(nearest.id))
        setGeoMessage(
          `Nearest location: ${nearest.name} (about ${Math.round(nearestKm * 1000)} m away)`
        )
      },
      () => {
        setGeoMessage('Location access was denied or unavailable.')
      }
    )
  }

  const queueReport = async (requestId) => {
    if (!user?.id) {
      setServerError('You need to be logged in to save this on your device.')
      return
    }
    try {
      const existing = await listItems(user.id)
      const descriptionText = description.trim()
      const duplicate = existing.some(
        (item) =>
          item.type === 'report' &&
          Number(item.payload.location_id) === Number(locationId) &&
          (item.payload.description || '') === descriptionText
      )
      if (duplicate) {
        setServerError('This report is already waiting to sync.')
        return
      }

      await addItem({
        id: requestId || createId(),
        userId: user.id,
        type: 'report',
        payload: {
          location_id: Number(locationId),
          report_type: 'Issue',
          description: descriptionText,
        },
      })

      setServerError('')
      setShowSuccess(false)
      setQueuedMessage(
        'Saved on this device. It will be sent automatically when you are back online.'
      )
      setAccessibilityType('')
      setLocationId('')
      setDescription('')
      setGeoMessage('')
      setSubmitted(false)
    } catch (err) {
      setServerError(err.message || 'Could not save report on this device')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setServerError('')
    setShowSuccess(false)
    setQueuedMessage('')
    setSubmitted(true)

    if (Object.keys(errors).length > 0) return

    const requestId = createId()

    if (!isOnline) {
      setIsSubmitting(true)
      try {
        await queueReport(requestId)
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    setIsSubmitting(true)
    try {
      await api.submitReport({
        location_id: Number(locationId),
        report_type: 'Issue',
        description: description.trim(),
        client_request_id: requestId,
      })

      setShowSuccess(true)
      setAccessibilityType('')
      setLocationId('')
      setDescription('')
      setGeoMessage('')
      setSubmitted(false)
    } catch (err) {
      if (isNetworkFailure(err)) {
        await queueReport(requestId)
      } else {
        setServerError(err.message || 'Failed to submit report')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return (
    <main className="max-w-2xl mx-auto px-6 py-4 break-words">
      <h1 className="text-2xl font-bold mb-2">Report an Accessibility Feature</h1>
      <p className="text-sm text-muted-foreground mb-8">
        Choose the type of feature, pick the location, and describe what you found.
      </p>

      {serverError && (
        <div className="mb-6">
          <ErrorMessage message={serverError} />
        </div>
      )}

      {showSuccess && (
        <div
          role="status"
          className="mb-6 rounded-md border border-border bg-secondary p-4 text-sm"
        >
          Report submitted. Thank you!{' '}
          <Link to="/map" className="underline underline-offset-2">
            Back to map
          </Link>
        </div>
      )}

      {queuedMessage && (
        <div
          role="status"
          className="mb-6 rounded-md border border-border bg-secondary p-4 text-sm"
        >
          {queuedMessage}{' '}
          <Link to="/map" className="underline underline-offset-2">
            Back to map
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <div>
          <label htmlFor="accessibilityType" className="block text-sm font-medium mb-1">
            Accessibility type
          </label>

          {/* Quick-pick buttons (with the example photo when an admin has uploaded one) */}
          <div className="flex flex-wrap gap-2 mb-2">
            {Object.entries(featureTypes).map(([key, type]) => {
              const catImg = categoryImages[key]
              const active = accessibilityType === key
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => changeType(key)}
                  aria-pressed={active}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    active
                      ? 'bg-primary/10 border-primary text-primary font-medium'
                      : 'border-border text-muted-foreground hover:bg-secondary'
                  }`}
                >
                  {catImg && (
                    <PhotoImage
                      filename={catImg.filename}
                      alt={type.label}
                      width={24}
                      height={24}
                      className="h-6 w-6 rounded object-cover"
                    />
                  )}
                  {type.label}
                </button>
              )
            })}
          </div>

          <select
            id="accessibilityType"
            value={accessibilityType}
            onChange={(e) => changeType(e.target.value)}
            className={fieldClass}
          >
            <option value="">Select a type</option>
            {Object.entries(featureTypes).map(([key, type]) => (
              <option key={key} value={key}>
                {type.label}
              </option>
            ))}
          </select>
          {submitted && errors.type && (
            <p className="text-sm text-red-700 mt-1">{errors.type}</p>
          )}
        </div>

        <div>
          <label htmlFor="locationId" className="block text-sm font-medium mb-1">
            Location
          </label>
          <select
            id="locationId"
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            disabled={!accessibilityType}
            className={`${fieldClass} disabled:opacity-60`}
          >
            <option value="">
              {accessibilityType ? 'Select a location' : 'Choose a type first'}
            </option>
            {visibleLocations.map((loc) => (
              <option key={loc.id} value={String(loc.id)}>
                {loc.name}
              </option>
            ))}
          </select>
          {submitted && errors.location && (
            <p className="text-sm text-red-700 mt-1">{errors.location}</p>
          )}

          <button
            type="button"
            onClick={handleUseCurrentLocation}
            className="mt-1 inline-flex min-h-[44px] items-center text-sm underline underline-offset-2 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Use my current location
          </button>
          {geoMessage && (
            <p role="status" className="text-sm text-muted-foreground mt-1">
              {geoMessage}
            </p>
          )}
        </div>

        <div>
          <p className="block text-sm font-medium mb-1">Map</p>
          {/* relative + z-0 keeps the map layers below the header and any menus */}
          <div className="relative z-0">
            <MapContainer
              center={lagosCenter}
              zoom={11}
              className="h-[280px] w-full rounded-md border border-border"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <FlyTo position={selectedPosition} />
              {visibleLocations.map((loc) => (
                <Marker
                  key={loc.id}
                  position={[Number(loc.latitude), Number(loc.longitude)]}
                  icon={markerIcon}
                  opacity={!locationId || String(loc.id) === locationId ? 1 : 0.5}
                  eventHandlers={{ click: () => setLocationId(String(loc.id)) }}
                />
              ))}
            </MapContainer>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Click a marker to select that location.
            {selectedPosition && (
              <>
                {' '}Selected: {selectedPosition[0].toFixed(5)}, {selectedPosition[1].toFixed(5)}
              </>
            )}
          </p>
        </div>

        <div>
          <label htmlFor="description" className="block text-sm font-medium mb-1">
            Description
          </label>
          <textarea
            id="description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`${fieldClass} resize-none`}
          />
          <p className="text-xs text-muted-foreground mt-1">{description.length}/1000</p>
          {submitted && errors.description && (
            <p className="text-sm text-red-700 mt-1">{errors.description}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full min-h-[44px] rounded-md bg-primary text-primary-foreground py-2.5 px-4 text-sm font-medium hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {isSubmitting ? 'Submitting...' : 'Submit Report'}
        </button>
      </form>
    </main>
  )
}

export default ReportAccessibility