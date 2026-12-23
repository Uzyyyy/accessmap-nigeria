import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useOnlineStatus } from '../hooks/useOnlineStatus.js'

import Button from '../components/Button.jsx'
import { PhotoThumbnail } from '../components/PhotoGallery.jsx'
import PhotoLightbox from '../components/PhotoLightbox.jsx'
import api from '../services/api.js'
import { featureTypes } from '../utils/featureTypes.js'
import { useAuth } from '../context/AuthContext'
import {
  addItem,
  createId,
  isNetworkFailure,
  listItems,
} from '../utils/offlineQueue.js'

const makeIcon = (iconUrl) =>
  L.icon({
    iconUrl,
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
  })

// Icons are created once (not on every render)
const defaultIcon = makeIcon('https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png')
const greenIcon = makeIcon(
  'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png'
)
const orangeIcon = makeIcon(
  'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-orange.png'
)
const pinIcon = makeIcon(
  'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png'
)

const getIcon = (featureType) => {
  const shape = featureTypes[featureType]?.shape
  if (shape === 'square') return greenIcon
  if (shape === 'cross') return orangeIcon
  return defaultIcon
}

const lagosCenter = [6.5244, 3.3792]

// Lagos bounding box for Nominatim viewbox [west, south, east, north]
const LAGOS_VIEWBOX = [2.9, 6.1, 4.1, 6.9]

// Area where new locations are accepted
const isInsideLagos = (lat, lng) => lat >= 6.2 && lat <= 6.7 && lng >= 3.0 && lng <= 3.8

const MAX_PHOTOS = 3
const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

// Same look as the Button component, for the new controls
const btnBase =
  'inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 px-4 min-h-[44px] disabled:opacity-60'
const btnPrimary = `${btnBase} bg-primary text-primary-foreground hover:bg-primary/90`
const btnSecondary = `${btnBase} bg-secondary text-secondary-foreground hover:bg-secondary/80`

const distanceMeters = (lat1, lng1, lat2, lng2) => {
  const R = 6371000
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

// Map click handler. useMapEvents always receives the same object.
const MapClickHandler = ({ onMapClick }) => {
  const handlerRef = useRef(onMapClick)
  useEffect(() => {
    handlerRef.current = onMapClick
  })

  const events = useMemo(
    () => ({
      click: (e) => {
        const target = e.originalEvent?.target
        // Ignore clicks on markers, popups and map controls
        if (target?.closest?.('.leaflet-marker-icon, .leaflet-popup, .leaflet-control')) return
        handlerRef.current([e.latlng.lat, e.latlng.lng])
      },
    }),
    []
  )

  useMapEvents(events)
  return null
}

// Fly to a position when it changes (never zoom out)
const FlyTo = ({ position }) => {
  const map = useMap()
  useEffect(() => {
    if (position) {
      map.flyTo(position, Math.max(map.getZoom(), 15))
    }
  }, [position, map])
  return null
}

const MapPage = () => {
  const navigate = useNavigate()
  const isOnline = useOnlineStatus()
  const { isAuthenticated, user } = useAuth()

  const [locations, setLocations] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [mapMessage, setMapMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedType, setSelectedType] = useState('all')
  const [locating, setLocating] = useState(false)

  // Find a place (Nominatim) search state - separate from filter search
  const [nominatimQuery, setNominatimQuery] = useState('')
  const [nominatimResults, setNominatimResults] = useState([])
  const [nominatimLoading, setNominatimLoading] = useState(false)
  const [nominatimError, setNominatimError] = useState('')
  const lastNominatimRequest = useRef(0)

  // Pin placement state
  const [pinPosition, setPinPosition] = useState(null) // [lat, lng]
  const [pinAddress, setPinAddress] = useState('')
  const [clickToPlaceEnabled, setClickToPlaceEnabled] = useState(false)
  const [bottomSheetOpen, setBottomSheetOpen] = useState(false)
  const closeButtonRef = useRef(null)

  // New location form state
  const [newLocationName, setNewLocationName] = useState('')
  const [newLocationType, setNewLocationType] = useState('')
  const [newLocationDescription, setNewLocationDescription] = useState('')
  const [newLocationAddress, setNewLocationAddress] = useState('')
  const [newLocationPhotos, setNewLocationPhotos] = useState([]) // {file, altText, preview}
  const [photoLightboxIndex, setPhotoLightboxIndex] = useState(null)
  const [creatingLocation, setCreatingLocation] = useState(false)
  const [createLocationError, setCreateLocationError] = useState('')
  const photosRef = useRef([])

  useEffect(() => {
    const loadLocations = async () => {
      setIsLoading(true)
      setError('')
      try {
        const data = await api.getLocations({ page: 1, limit: 100 })
        setLocations(data.data.locations || [])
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

    loadLocations()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Calculated during render (not copied into state), so it cannot loop
  const filteredLocations = useMemo(
    () =>
      locations.filter((loc) => {
        const query = searchQuery.toLowerCase()
        const matchesSearch =
          !query ||
          loc.name?.toLowerCase().includes(query) ||
          loc.address?.toLowerCase().includes(query) ||
          loc.description?.toLowerCase().includes(query)
        const matchesType = selectedType === 'all' || loc.feature_type === selectedType
        return matchesSearch && matchesType
      }),
    [locations, searchQuery, selectedType]
  )

  // Existing locations within 30 m of the pin (all locations, so filters cannot hide duplicates)
  const nearbyLocations = useMemo(() => {
    if (!pinPosition) return []
    return locations.filter((loc) => {
      const lat = Number(loc.latitude)
      const lng = Number(loc.longitude)
      if (isNaN(lat) || isNaN(lng)) return false
      return distanceMeters(pinPosition[0], pinPosition[1], lat, lng) <= 30
    })
  }, [pinPosition, locations])

  // Drop a pin if it is inside Lagos
  const placePin = useCallback((position, address = '') => {
    if (!isInsideLagos(position[0], position[1])) {
      setMapMessage('That point is outside the Lagos area, so information cannot be added there.')
      return false
    }
    setMapMessage('')
    setSuccessMessage('')
    setPinPosition(position)
    setPinAddress(address)
    setBottomSheetOpen(true)
    return true
  }, [])

  const handleMapClick = useCallback(
    (position) => {
      if (!clickToPlaceEnabled) return
      placePin(position)
    },
    [clickToPlaceEnabled, placePin]
  )

  // Nominatim "Find a place" search (button or Enter only, 1 request per second)
  const handleNominatimSearch = async (e) => {
    if (e) {
      e.preventDefault()
    }
    const query = nominatimQuery.trim()
    if (!query) {
      setNominatimError('')
      setNominatimResults([])
      return
    }

    if (!isOnline) {
      setNominatimError('Place search needs an internet connection')
      setNominatimResults([])
      return
    }

    const now = Date.now()
    if (now - lastNominatimRequest.current < 1000) {
      setNominatimError('Please wait before searching again.')
      return
    }

    setNominatimLoading(true)
    setNominatimError('')
    lastNominatimRequest.current = now

    try {
      const viewbox = LAGOS_VIEWBOX.join(',')
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=ng&viewbox=${viewbox}&bounded=1&accept-language=en&q=${encodeURIComponent(query)}`
      )
      if (!response.ok) throw new Error('Place search failed')
      const results = await response.json()
      setNominatimResults(results || [])
      if (!results || results.length === 0) {
        setNominatimError('No places found. Try a different name.')
      }
    } catch (err) {
      setNominatimError(err.message || 'Failed to search for places')
      setNominatimResults([])
    } finally {
      setNominatimLoading(false)
    }
  }

  const handleNominatimSelect = (place) => {
    const lat = parseFloat(place.lat)
    const lng = parseFloat(place.lon)
    if (isNaN(lat) || isNaN(lng)) return
    setNominatimResults([])
    setNominatimQuery('')
    setNominatimError('')
    if (placePin([lat, lng], place.display_name || '')) {
      setClickToPlaceEnabled(false)
    }
  }

  const handleUseCurrentLocation = () => {
    setMapMessage('')
    if (!navigator.geolocation) {
      setMapMessage('Your browser does not support location services.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords
        if (placePin([latitude, longitude])) {
          setClickToPlaceEnabled(false)
        }
        setLocating(false)
      },
      () => {
        setMapMessage('Location access was denied or unavailable.')
        setLocating(false)
      },
      { timeout: 10000 }
    )
  }

  // Reverse geocode the pin to suggest an address (waits briefly, one request at a time)
  useEffect(() => {
    if (!pinPosition || !isOnline) return

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${pinPosition[0]}&lon=${pinPosition[1]}&zoom=18&accept-language=en`,
          { signal: controller.signal }
        )
        if (!response.ok) return
        const data = await response.json()
        if (data.display_name) {
          setPinAddress(data.display_name)
        }
      } catch (err) {
        // Ignore reverse geocoding errors silently
      }
    }, 700)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [pinPosition, isOnline])

  // Close the panel with the Escape key and move focus to the Close button when it opens
  useEffect(() => {
    if (!bottomSheetOpen) return
    closeButtonRef.current?.focus()
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setBottomSheetOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [bottomSheetOpen])

  // Free photo preview memory
  useEffect(() => {
    photosRef.current = newLocationPhotos
  }, [newLocationPhotos])

  useEffect(() => {
    return () => {
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.preview))
    }
  }, [])

  const resetForm = () => {
    newLocationPhotos.forEach((photo) => URL.revokeObjectURL(photo.preview))
    setNewLocationName('')
    setNewLocationType('')
    setNewLocationDescription('')
    setNewLocationAddress('')
    setNewLocationPhotos([])
    setCreateLocationError('')
  }

  const handleAddToExisting = (locationId) => {
    setBottomSheetOpen(false)
    setPinPosition(null)
    setPinAddress('')
    setClickToPlaceEnabled(false)
    navigate(`/report?location_id=${locationId}`)
  }

  const queueLocation = async (requestId) => {
    if (!user?.id) {
      throw new Error('You need to be logged in to save this on your device.')
    }
    const name = newLocationName.trim()
    const existing = await listItems(user.id)
    const duplicate = existing.some(
      (item) =>
        item.type === 'location' &&
        (item.payload.name || '').trim().toLowerCase() === name.toLowerCase() &&
        item.payload.feature_type === newLocationType &&
        Math.abs(Number(item.payload.latitude) - pinPosition[0]) < 0.0001 &&
        Math.abs(Number(item.payload.longitude) - pinPosition[1]) < 0.0001
    )
    if (duplicate) {
      throw new Error('This location is already waiting to sync.')
    }

    const description = newLocationDescription.trim()
    await addItem({
      id: requestId,
      userId: user.id,
      type: 'location',
      payload: {
        name,
        description: description || undefined,
        address: newLocationAddress.trim() || pinAddress || undefined,
        feature_type: newLocationType,
        latitude: pinPosition[0],
        longitude: pinPosition[1],
        report_description:
          description || `New ${newLocationType} reported by community member`,
      },
      photos: newLocationPhotos.map((photo) => ({
        blob: photo.file.slice(0, photo.file.size, photo.file.type),
        name: photo.file.name,
        alt_text: photo.altText.trim(),
      })),
    })

    setBottomSheetOpen(false)
    setPinPosition(null)
    setPinAddress('')
    setClickToPlaceEnabled(false)
    resetForm()
    setSuccessMessage(
      'Saved on this device. It will be sent automatically when you are back online.'
    )
  }

  const handleCreateLocation = async (e) => {
    e.preventDefault()
    setCreateLocationError('')

    if (!pinPosition) {
      setCreateLocationError('No location selected.')
      return
    }
    if (!newLocationName.trim()) {
      setCreateLocationError('Location name is required.')
      return
    }
    if (!newLocationType) {
      setCreateLocationError('Please select an accessibility type.')
      return
    }
    if (newLocationDescription.length > 1000) {
      setCreateLocationError('Description must be 1000 characters or fewer.')
      return
    }
    if (newLocationPhotos.some((photo) => !photo.altText.trim())) {
      setCreateLocationError('Please describe each photo in a few words.')
      return
    }

    const lat = pinPosition[0]
    const lng = pinPosition[1]
    if (!isInsideLagos(lat, lng)) {
      setCreateLocationError('Location must be within Lagos, Nigeria.')
      return
    }

    const requestId = createId()
    setCreatingLocation(true)
    try {
      if (!isOnline) {
        await queueLocation(requestId)
        return
      }

      let created
      try {
        created = await api.createLocationWithReport(
          newLocationName.trim(),
          newLocationDescription.trim() || undefined,
          newLocationAddress.trim() || pinAddress || undefined,
          newLocationType,
          lat,
          lng,
          newLocationDescription.trim() ||
            `New ${newLocationType} reported by community member`,
          requestId
        )
      } catch (err) {
        if (isNetworkFailure(err)) {
          await queueLocation(requestId)
          return
        }
        throw err
      }

      let photoWarning = ''

      // Upload photos (up to 3) after the location is created
      if (newLocationPhotos.length > 0) {
        try {
          let newId = created?.data?.location?.id ?? created?.data?.id
          if (!newId) {
            const allLocs = await api.getLocations({ page: 1, limit: 100 })
            const match = allLocs.data.locations?.find(
              (l) =>
                l.name === newLocationName.trim() &&
                Math.abs(Number(l.latitude) - lat) < 0.0001 &&
                Math.abs(Number(l.longitude) - lng) < 0.0001
            )
            newId = match?.id
          }
          if (!newId) throw new Error('Could not find the new location')
          const photoRequests = newLocationPhotos.map(() => createId())
          for (let i = 0; i < newLocationPhotos.length; i++) {
            const photo = newLocationPhotos[i]
            try {
              await api.uploadLocationImage(
                newId,
                photo.file,
                photo.altText.trim(),
                photoRequests[i]
              )
            } catch (photoErr) {
              if (isNetworkFailure(photoErr)) {
                if (user?.id == null) throw photoErr
                try {
                  for (let j = i; j < newLocationPhotos.length; j++) {
                    const queuedPhoto = newLocationPhotos[j]
                    await addItem({
                      id: photoRequests[j],
                      userId: user.id,
                      type: 'photo',
                      payload: {
                        location_id: newId,
                        alt_text: queuedPhoto.altText.trim(),
                      },
                      photos: [
                        {
                          blob: queuedPhoto.file.slice(
                            0,
                            queuedPhoto.file.size,
                            queuedPhoto.file.type
                          ),
                          name: queuedPhoto.file.name,
                          alt_text: queuedPhoto.altText.trim(),
                        },
                      ],
                    })
                  }
                  photoWarning =
                    ' Your remaining photos were saved on this device and will be sent automatically when you are back online.'
                } catch (queueErr) {
                  photoWarning = ` The location was added, but some photos were not uploaded or saved: ${queueErr.message}`
                }
                break
              }
              throw photoErr
            }
          }
        } catch (photoErr) {
          photoWarning = ' Your photos could not be uploaded; you can add them from the location page.'
        }
      }

      setBottomSheetOpen(false)
      setPinPosition(null)
      setPinAddress('')
      setClickToPlaceEnabled(false)
      resetForm()
      setSuccessMessage(
        `Location added. It is shown as community submitted, not yet verified.${photoWarning}`
      )

      // Show the new location on the map right away
      const data = await api.getLocations({ page: 1, limit: 100 })
      setLocations(data.data.locations || [])
    } catch (err) {
      setCreateLocationError(err.message || 'Failed to create location')
    } finally {
      setCreatingLocation(false)
    }
  }

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (newLocationPhotos.length >= MAX_PHOTOS) {
      setCreateLocationError(`You can add up to ${MAX_PHOTOS} photos.`)
      return
    }
    if (!PHOTO_TYPES.includes(file.type)) {
      setCreateLocationError('Photos must be JPG, PNG or WebP.')
      return
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setCreateLocationError('Each photo must be 5 MB or smaller.')
      return
    }
    setNewLocationPhotos((prev) => [...prev, { file, altText: '', preview: URL.createObjectURL(file) }])
    setCreateLocationError('')
  }

  const handleAltTextChange = (index, value) => {
    setNewLocationPhotos((prev) =>
      prev.map((photo, i) => (i === index ? { ...photo, altText: value } : photo))
    )
  }

  const removePhoto = (index) => {
    setNewLocationPhotos((prev) => {
      URL.revokeObjectURL(prev[index].preview)
      return prev.filter((_, i) => i !== index)
    })
  }

  if (isLoading) {
    return (
      <section className="bg-background text-foreground">
        <main className="max-w-7xl mx-auto py-12 px-6">
          <div className="flex items-center justify-center h-64">
            <p>Loading map...</p>
          </div>
        </main>
      </section>
    )
  }

  return (
    <section className="bg-background text-foreground min-h-[100dvh] pb-[env(safe-area-inset-bottom)]">
      <main className="max-w-7xl mx-auto px-6 py-4 break-words">
        <h2 className="text-xl font-bold mb-4">Lagos Accessibility Map</h2>

        {error && (
          <div className="mb-4 rounded-md border border-red-200 p-4 text-red-800">
            {error}
          </div>
        )}

        {successMessage && (
          <div role="status" className="mb-4 rounded-md border border-border bg-secondary p-4 text-sm">
            {successMessage}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 mb-4 pb-1">
          <input
            type="text"
            placeholder="Search locations..."
            aria-label="Search locations"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 min-w-[200px] rounded-md border border-border px-3 py-2 text-base"
          />
          <Button
            variant="secondary"
            className="px-4 py-2"
            onClick={() => {
              setSearchQuery('')
              setSelectedType('all')
            }}
          >
            Reset
          </Button>
        </div>

        <div className="flex overflow-x-auto gap-2 mb-4 pb-1">
          {Object.keys(featureTypes).map((typeKey) => (
            <Button
              key={typeKey}
              variant={selectedType === typeKey ? 'primary' : 'secondary'}
              className="px-3 py-1.5 text-base whitespace-nowrap shrink-0"
              onClick={() => setSelectedType(typeKey)}
            >
              {featureTypes[typeKey].label}
            </Button>
          ))}
        </div>

        {/* Find a place search (Nominatim) */}
        <div className="mb-4 relative">
          <form onSubmit={handleNominatimSearch}>
            <label htmlFor="find-place" className="block text-sm font-medium mb-1">
              Find a place
            </label>
            <div className="flex flex-col sm:flex-row gap-2 items-stretch">
              <input
                id="find-place"
                type="text"
                placeholder="e.g. University of Lagos, Ikeja City Mall..."
                value={nominatimQuery}
                onChange={(e) => setNominatimQuery(e.target.value)}
                className="flex-1 min-w-0 min-h-[44px] rounded-md border border-border px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <button
                type="submit"
                disabled={!nominatimQuery.trim() || nominatimLoading}
                className={`${btnPrimary} sm:min-w-[110px]`}
              >
                {nominatimLoading ? 'Searching...' : 'Search'}
              </button>
            </div>
            {nominatimError && (
              <p role="status" className="text-sm text-red-700 mt-1">
                {nominatimError}
              </p>
            )}
          </form>

          {nominatimResults.length > 0 && !nominatimLoading && (
            <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-md border border-border bg-background shadow-lg">
              {nominatimResults.map((place) => (
                <li key={place.place_id} className="border-b border-border last:border-0">
                  <button
                    type="button"
                    onClick={() => handleNominatimSelect(place)}
                    className="w-full text-left px-3 py-3 text-sm hover:bg-secondary focus-visible:outline-none focus-visible:bg-secondary"
                  >
                    {place.display_name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-2">
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            className={btnSecondary}
          >
            {locating ? 'Finding your location...' : 'Use my current location'}
          </button>
          <button
            type="button"
            onClick={() => setClickToPlaceEnabled(!clickToPlaceEnabled)}
            aria-pressed={clickToPlaceEnabled}
            className={clickToPlaceEnabled ? btnPrimary : btnSecondary}
          >
            {clickToPlaceEnabled ? 'Click to place: ON' : 'Click to place: OFF'}
          </button>
          {pinPosition && !bottomSheetOpen && (
            <button type="button" onClick={() => setBottomSheetOpen(true)} className={btnSecondary}>
              Add information
            </button>
          )}
        </div>

        {mapMessage && (
          <p role="status" className="text-sm text-red-700 mb-2">
            {mapMessage}
          </p>
        )}
        {clickToPlaceEnabled && (
          <p role="status" className="text-sm text-muted-foreground mb-2">
            Click anywhere on the map to drop a pin.
          </p>
        )}

        {/* relative + z-0 keeps the map's layers below the header, dropdown and panel */}
        <div className="relative z-0">
          <MapContainer
            center={lagosCenter}
            zoom={12}
            className="h-[58dvh] sm:h-[500px] w-full rounded-lg border border-border"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <MapClickHandler onMapClick={handleMapClick} />

            {pinPosition && <FlyTo position={pinPosition} />}

            {/* Dropped pin marker */}
            {pinPosition && (
              <Marker position={pinPosition} icon={pinIcon}>
                <Popup>
                  <div className="text-sm">
                    <h3 className="font-medium">New location pin</h3>
                    <p className="text-xs">
                      {pinPosition[0].toFixed(5)}, {pinPosition[1].toFixed(5)}
                    </p>
                    <button
                      type="button"
                      onClick={() => setBottomSheetOpen(true)}
                      className="underline text-xs"
                    >
                      Add information
                    </button>
                  </div>
                </Popup>
              </Marker>
            )}

            {filteredLocations
              .filter((loc) => !isNaN(Number(loc.latitude)) && !isNaN(Number(loc.longitude)))
              .map((loc) => {
                const isUnverified = !loc.verified && loc.created_by
                return (
                  <Marker
                    key={loc.id}
                    position={[Number(loc.latitude), Number(loc.longitude)]}
                    icon={getIcon(loc.feature_type)}
                  >
                    <Popup>
                      <div className="text-sm">
                        <h3 className="font-medium">{loc.name}</h3>
                        <p className="text-xs mb-2">{loc.feature_type}</p>
                        {isUnverified && (
                          <p className="text-xs text-muted-foreground mb-2">
                            Community submitted, not yet verified
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => navigate(`/locations/${loc.id}`)}
                          className="underline text-xs"
                        >
                          View Details
                        </button>
                      </div>
                    </Popup>
                  </Marker>
                )
              })}
          </MapContainer>
        </div>

        {/* Nearby existing locations prompt (shown while the panel is closed) */}
        {pinPosition && nearbyLocations.length > 0 && !bottomSheetOpen && (
          <div className="mt-4 rounded-md border border-border bg-secondary p-4">
            <p className="text-sm text-foreground mb-3">
              Found {nearbyLocations.length} existing location(s) nearby. Add to one, or create a new one:
            </p>
            <div className="flex flex-wrap gap-2">
              {nearbyLocations.map((loc) => (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => handleAddToExisting(loc.id)}
                  className={btnSecondary}
                >
                  Add to {loc.name}
                </button>
              ))}
              <button type="button" onClick={() => setBottomSheetOpen(true)} className={btnPrimary}>
                New location
              </button>
            </div>
          </div>
        )}

        <div className="mt-6">
          {filteredLocations.length === 0 ? (
            <div className="p-6 text-center">
              <h3 className="text-lg font-medium mb-2">No locations found</h3>
              <p className="text-muted-foreground">Try adjusting your search or filters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 fade-in">
              {filteredLocations.map((loc) => {
                const isUnverified = !loc.verified && loc.created_by
                return (
                  <div key={loc.id} className="rounded-md border border-border p-4 flex flex-col">
                    <span className="self-start rounded-md bg-primary/10 text-primary px-2.5 py-1 text-xs font-medium mb-3">
                      {loc.feature_type}
                    </span>
                    <h3 className="font-medium truncate">{loc.name}</h3>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {loc.description || 'No description available'}
                    </p>
                    {isUnverified && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Community submitted, not yet verified
                      </p>
                    )}
                    <div className="mt-3">
                      <Button variant="link" onClick={() => navigate(`/locations/${loc.id}`)}>
                        View Details
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </main>

      {photoLightboxIndex !== null && newLocationPhotos[photoLightboxIndex] && (
        <PhotoLightbox
          photos={newLocationPhotos.map((photo, index) => ({
            id: photo.preview,
            src: photo.preview,
            alt_text: photo.altText || `Photo ${index + 1} preview`,
            created_at: null,
          }))}
          startIndex={photoLightboxIndex}
          onClose={() => setPhotoLightboxIndex(null)}
        />
      )}

      {/* Add-information panel: bottom sheet on phones, side panel on large screens */}
      {bottomSheetOpen && pinPosition && (
        <div className="fixed inset-0 z-[1100] lg:pointer-events-none">
          <div
            onClick={() => setBottomSheetOpen(false)}
            className="absolute inset-0 bg-black/40 backdrop-fade lg:hidden"
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-labelledby="add-location-heading"
            className="sheet-up absolute inset-x-0 bottom-0 max-h-[70dvh] overflow-y-auto overscroll-contain rounded-t-2xl border border-border bg-background p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl break-words lg:pointer-events-auto lg:inset-x-auto lg:right-4 lg:top-28 lg:bottom-4 lg:max-h-none lg:w-[26rem] lg:rounded-2xl"
          >
            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => setBottomSheetOpen(false)}
              className="absolute right-2 top-2 inline-flex h-11 w-11 items-center justify-center rounded-md text-2xl text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Close"
            >
              &times;
            </button>

            <h3 id="add-location-heading" className="text-xl font-bold mb-4 pr-10">
              Add location information
            </h3>

            <p className="text-sm text-muted-foreground mb-4">
              <span className="font-medium">Coordinates:</span> {pinPosition[0].toFixed(5)},{' '}
              {pinPosition[1].toFixed(5)}
            </p>

            {pinAddress && (
              <div className="mb-4">
                <p className="block text-sm font-medium mb-1">Suggested address</p>
                <p className="text-sm text-muted-foreground">{pinAddress}</p>
              </div>
            )}

            {nearbyLocations.length > 0 && (
              <div className="mb-4">
                <p className="text-sm font-medium text-muted-foreground mb-2">
                  Existing locations nearby:
                </p>
                <div className="space-y-2">
                  {nearbyLocations.map((loc) => (
                    <div
                      key={loc.id}
                      className="rounded-md border border-border p-3 flex items-center justify-between gap-3"
                    >
                      <span className="text-sm font-medium">{loc.name}</span>
                      <button
                        type="button"
                        onClick={() => handleAddToExisting(loc.id)}
                        className={`${btnSecondary} shrink-0`}
                      >
                        Add to this
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-3 border-t border-border pt-3">
                  <p className="text-xs text-muted-foreground">Or create a new location:</p>
                </div>
              </div>
            )}

            {!isAuthenticated ? (
              <div className="rounded-md border border-border p-4 bg-secondary mb-4">
                <p className="text-sm text-muted-foreground mb-3">
                  Log in to add information about this location.
                </p>
                <button type="button" onClick={() => navigate('/login')} className={`${btnPrimary} w-full`}>
                  Log in
                </button>
              </div>
            ) : (
              <form onSubmit={handleCreateLocation} noValidate className="space-y-4">
                <div>
                  <label htmlFor="bottom-sheet-name" className="block text-sm font-medium mb-1">
                    Location name
                  </label>
                  <input
                    id="bottom-sheet-name"
                    type="text"
                    value={newLocationName}
                    onChange={(e) => setNewLocationName(e.target.value)}
                    placeholder="e.g. University of Lagos Ramp"
                    className="w-full rounded-md border border-border px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>

                <div>
                  <label htmlFor="bottom-sheet-type" className="block text-sm font-medium mb-1">
                    Accessibility type
                  </label>
                  <select
                    id="bottom-sheet-type"
                    value={newLocationType}
                    onChange={(e) => setNewLocationType(e.target.value)}
                    className="w-full rounded-md border border-border px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <option value="">Select a type</option>
                    {Object.values(featureTypes).map((type) => (
                      <option key={type.label} value={type.label}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="bottom-sheet-description" className="block text-sm font-medium mb-1">
                    Description
                  </label>
                  <textarea
                    id="bottom-sheet-description"
                    rows={3}
                    value={newLocationDescription}
                    onChange={(e) => setNewLocationDescription(e.target.value)}
                    placeholder="Describe the accessibility feature..."
                    className="w-full rounded-md border border-border px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary resize-none"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {newLocationDescription.length}/1000
                  </p>
                </div>

                <div>
                  <label htmlFor="bottom-sheet-address" className="block text-sm font-medium mb-1">
                    Address
                  </label>
                  <input
                    id="bottom-sheet-address"
                    type="text"
                    value={newLocationAddress}
                    onChange={(e) => setNewLocationAddress(e.target.value)}
                    placeholder="Street address or landmark..."
                    className="w-full rounded-md border border-border px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>

                {/* Photos (up to 3) */}
                <div>
                  <p className="block text-sm font-medium mb-2">Photos (up to {MAX_PHOTOS})</p>
                  <div className="space-y-3">
                    {newLocationPhotos.map((photo, index) => (
                      <div
                        key={photo.preview}
                        className="flex items-center gap-3 p-3 rounded-md border border-border"
                      >
                        <button
                          type="button"
                          onClick={() => setPhotoLightboxIndex(index)}
                          aria-label={`View photo: ${photo.altText || `Photo ${index + 1} preview`}`}
                          className="h-12 w-12 min-h-[44px] min-w-[44px] shrink-0 overflow-hidden rounded-md border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <PhotoThumbnail
                            src={photo.preview}
                            alt={photo.altText || `Photo ${index + 1} preview`}
                            width={48}
                            height={48}
                            className="h-full w-full object-cover"
                          />
                        </button>
                        <div className="flex-1 min-w-0">
                          <label
                            htmlFor={`photo-alt-${index}`}
                            className="block text-xs font-medium mb-1"
                          >
                            Description for photo {index + 1}
                          </label>
                          <input
                            id={`photo-alt-${index}`}
                            type="text"
                            value={photo.altText}
                            onChange={(e) => handleAltTextChange(index, e.target.value)}
                            placeholder="Brief description"
                            className="w-full rounded-md border border-border px-2 py-1 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removePhoto(index)}
                          className="min-h-[44px] px-2 text-sm text-red-700 underline hover:text-red-900"
                          aria-label={`Remove photo ${index + 1}`}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    {newLocationPhotos.length < MAX_PHOTOS && (
                      <div className="pt-1">
                        <label
                          htmlFor="bottom-sheet-photo"
                          className="block text-xs font-medium mb-1"
                        >
                          Add photo {newLocationPhotos.length + 1}
                        </label>
                        <input
                          id="bottom-sheet-photo"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handlePhotoChange}
                          className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {createLocationError && (
                  <p role="alert" className="text-sm text-red-700">
                    {createLocationError}
                  </p>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setBottomSheetOpen(false)}
                    disabled={creatingLocation}
                    className={`${btnSecondary} flex-1`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingLocation || !newLocationName.trim() || !newLocationType}
                    className={`${btnPrimary} flex-1`}
                  >
                    {creatingLocation ? 'Creating...' : 'Create Location'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

export default MapPage