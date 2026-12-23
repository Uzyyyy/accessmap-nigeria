const APP_CACHE = 'accessmap-app-v5'
const API_CACHE = 'accessmap-api-v5'
const UPLOADS_CACHE = 'accessmap-uploads-v5'
const MAP_CACHE = 'accessmap-map-v5'
const MAP_CACHE_LIMIT = 60
const UPLOADS_CACHE_LIMIT = 60
const API_TIMEOUT_MS = 4000

const APP_SHELL = ['/']
const CURRENT_CACHES = [APP_CACHE, API_CACHE, UPLOADS_CACHE, MAP_CACHE]

// Endpoints that must never be stored in a shared cache:
// private/token-required data or mutating requests.
const UNCACHEABLE_PREFIXES = ['/api/auth/', '/api/admin/', '/api/reports']

const isCacheableLocationsApi = (pathname) =>
  pathname === '/api/locations' ||
  /^\/api\/locations\/[^/]+$/.test(pathname) ||
  /^\/api\/locations\/[^/]+\/ratings$/.test(pathname)

const isMapResource = (url) =>
  url.hostname.includes('tile.openstreetmap.org') ||
  (url.hostname.includes('unpkg.com') &&
    (url.pathname.includes('marker-icon') || url.pathname.includes('marker-shadow'))) ||
  ((url.hostname.includes('github.com') || url.hostname.includes('githubusercontent.com')) &&
    url.pathname.includes('marker-icon'))

const isCacheableResponse = (response) =>
  response && (response.ok || response.type === 'opaque')

async function trimCache(cacheName, limit) {
  try {
    const cache = await caches.open(cacheName)
    const keys = await cache.keys()
    while (keys.length > limit) {
      const oldest = keys.shift()
      if (!oldest) break
      await cache.delete(oldest)
    }
  } catch (err) {
    // Ignore cache trimming errors
  }
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(APP_CACHE)
  try {
    const response = await fetch(request)
    if (response && response.ok) {
      try {
        await cache.put('/', response.clone())
      } catch (err) {
        // Ignore cache write errors
      }
    }
    return response
  } catch (err) {
    const cached = await cache.match('/')
    if (cached) return cached
    return new Response('You are offline.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain' },
    })
  }
}

async function cacheFirstAsset(request) {
  const cache = await caches.open(APP_CACHE)
  const cached = await cache.match(request)
  if (cached) return cached
  try {
    const response = await fetch(request)
    if (isCacheableResponse(response)) {
      try {
        await cache.put(request, response.clone())
      } catch (err) {
        // Ignore cache write errors
      }
    }
    return response
  } catch (err) {
    const fallback = await cache.match('/')
    if (fallback) return fallback
    throw err
  }
}

async function networkFirstLocations(request) {
  const cache = await caches.open(API_CACHE)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS)
  try {
    let response
    try {
      response = await fetch(request, { signal: controller.signal })
    } finally {
      clearTimeout(timer)
    }
    if (response && response.ok) {
      try {
        await cache.put(request, response.clone())
      } catch (err) {
        // Ignore cache write errors
      }
    }
    return response
  } catch (err) {
    clearTimeout(timer)
    const cached = await cache.match(request)
    if (cached) return cached
    return new Response(
      JSON.stringify({
        success: false,
        message: 'You are offline. This data is not available offline.',
      }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    )
  }
}

async function cacheFirstMap(request) {
  const cache = await caches.open(MAP_CACHE)
  const cached = await cache.match(request)
  if (cached) return cached
  try {
    const response = await fetch(request)
    if (isCacheableResponse(response)) {
      try {
        await cache.put(request, response.clone())
        await trimCache(MAP_CACHE, MAP_CACHE_LIMIT)
      } catch (err) {
        // Ignore cache write errors
      }
    }
    return response
  } catch (err) {
    return new Response('', { status: 204 })
  }
}

async function cacheFirstUpload(request) {
  const cache = await caches.open(UPLOADS_CACHE)
  const cached = await cache.match(request)
  if (cached) return cached
  try {
    const response = await fetch(request)
    if (isCacheableResponse(response)) {
      try {
        await cache.put(request, response.clone())
        await trimCache(UPLOADS_CACHE, UPLOADS_CACHE_LIMIT)
      } catch (err) {
        // Ignore cache write errors
      }
    }
    return response
  } catch (err) {
    return new Response('', { status: 504 })
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP_CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !CURRENT_CACHES.includes(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  if (request.method !== 'GET') return

  // Never cache private or mutating API endpoints
  if (UNCACHEABLE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return

  // App navigations: network first, fall back to the cached app shell
  if (request.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith(networkFirstNavigation(request))
    return
  }

  // Public locations, location details and ratings: network first with timeout, then cache
  if (
    isCacheableLocationsApi(url.pathname) &&
    !UNCACHEABLE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))
  ) {
    event.respondWith(networkFirstLocations(request))
    return
  }

  // Other API routes are never cached
  if (url.pathname.startsWith('/api/')) return

  // Photos from /uploads: cache first, limited in number
  if (url.pathname.startsWith('/uploads/')) {
    event.respondWith(cacheFirstUpload(request))
    return
  }

  // Map tiles and marker images: cache first, never block the app
  if (isMapResource(url)) {
    event.respondWith(cacheFirstMap(request))
    return
  }

  // Built assets: cache first
  if (url.origin === self.location.origin && url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirstAsset(request))
    return
  }

  // Other same-origin static files: cache first
  if (url.origin === self.location.origin) {
    event.respondWith(cacheFirstAsset(request))
    return
  }
})
