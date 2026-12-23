const API_BASE = import.meta.env.VITE_API_URL

const TOKEN_KEY = 'accessmap_token'
const USER_CACHE_KEY = 'accessmap_user'

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch (err) {
    return null
  }
}
export const setToken = (token) => {
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch (err) {
    // Storage may be unavailable in private browsing
  }
}
export const clearToken = () => {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch (err) {
    // Storage may be unavailable in private browsing
  }
}

export const getCachedUser = () => {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || parsed.id == null) return null
    return {
      id: parsed.id,
      name: parsed.name || '',
      role: parsed.role || 'USER',
    }
  } catch (err) {
    return null
  }
}

export const setCachedUser = (user) => {
  if (!user || user.id == null) return
  try {
    localStorage.setItem(
      USER_CACHE_KEY,
      JSON.stringify({ id: user.id, name: user.name || '', role: user.role || 'USER' })
    )
  } catch (err) {
    // Storage may be unavailable in private browsing
  }
}

export const clearCachedUser = () => {
  try {
    localStorage.removeItem(USER_CACHE_KEY)
  } catch (err) {
    // Storage may be unavailable in private browsing
  }
}

export const imageUrl = (filename) => {
  if (!filename) return ''
  const base = String(API_BASE || '').replace(/\/+$/, '')
  return `${base}/uploads/${String(filename).replace(/^\/+/, '')}`
}

const authHeaders = () => {
  const token = getToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}


const api = {
  async getLocations(params = {}) {
    const queryParams = new URLSearchParams()
    if (params.page) queryParams.append('page', params.page.toString())
    if (params.limit) queryParams.append('limit', params.limit.toString())
    if (params.feature_type) queryParams.append('feature_type', params.feature_type)
    if (params.verified !== undefined) queryParams.append('verified', params.verified.toString())
    if (params.search) queryParams.append('search', params.search)

    const response = await fetch(`${API_BASE}/api/locations?${queryParams.toString()}`, {
      
    })

    if (!response.ok) {
      throw new Error('Failed to fetch locations')
    }
    return response.json()
  },

  async getLocationById(id) {
    const response = await fetch(`${API_BASE}/api/locations/${id}`, {
      
    })

    if (!response.ok) {
      throw new Error('Failed to fetch location')
    }
    return response.json()
  },

  async register(name, email, password) {
    const response = await fetch(`${API_BASE}/api/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      
      body: JSON.stringify({ name, email, password }),
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || 'Registration failed')
    }
    return response.json()
  },

  async login(email, password) {
    const response = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      
      body: JSON.stringify({ email, password }),
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.message || 'Login failed')
    }
    const data = await response.json()
setToken(data.data.token)
return data
  },

  async getCurrentUser() {
  const response = await fetch(`${API_BASE}/api/auth/me`, {
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const error = new Error('Failed to get user info')
    error.status = response.status
    throw error
  }
  return response.json()
},

  async submitReport(reportData) {
  const response = await fetch(`${API_BASE}/api/reports`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify(reportData),
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const error = new Error(errorData.message || 'Failed to submit report')
    error.status = response.status
    throw error
  }
  return response.json()
},

async createLocation(name, description, address, feature_type, latitude, longitude) {
  const response = await fetch(`${API_BASE}/api/locations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify({ name, description, address, feature_type, latitude, longitude }),
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to create location')
  }
  return response.json()
},

async createLocationWithReport(name, description, address, feature_type, latitude, longitude, report_description, client_request_id) {
  const response = await fetch(`${API_BASE}/api/locations/community`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify({
      name,
      description,
      address,
      feature_type,
      latitude,
      longitude,
      report_description,
      ...(client_request_id ? { client_request_id } : {}),
    }),
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const error = new Error(errorData.message || 'Failed to create location and report')
    error.status = response.status
    throw error
  }
  return response.json()
},

async getReportsByLocation(locationId, params = {}) {
  const queryParams = new URLSearchParams()
  if (params.page) queryParams.append('page', params.page.toString())
  if (params.limit) queryParams.append('limit', params.limit.toString())

  const response = await fetch(`${API_BASE}/api/reports?location_id=${locationId}&${queryParams.toString()}`, {
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to fetch reports')
  }
  return response.json()
},

async verifyReport(reportId) {
  const response = await fetch(`${API_BASE}/api/reports/${reportId}/verify`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const error = new Error(errorData.message || 'Failed to verify report')
    error.status = response.status
    throw error
  }
  return response.json()
},

async disputeReport(reportId) {
  const response = await fetch(`${API_BASE}/api/reports/${reportId}/dispute`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const error = new Error(errorData.message || 'Failed to dispute report')
    error.status = response.status
    throw error
  }
  return response.json()
},

async createRating(locationId, rating, comment, client_request_id) {
  const response = await fetch(`${API_BASE}/api/locations/${locationId}/ratings`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      rating,
      comment,
      ...(client_request_id ? { client_request_id } : {}),
    }),
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const error = new Error(errorData.message || 'Failed to submit rating')
    error.status = response.status
    throw error
  }
  return response.json()
},

async getRatingsByLocation(locationId) {
  const response = await fetch(`${API_BASE}/api/locations/${locationId}/ratings`, {
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to fetch ratings')
  }
  return response.json()
},

async getUsers(page = 1, limit = 20) {
  const queryParams = new URLSearchParams()
  queryParams.append('page', page.toString())
  queryParams.append('limit', limit.toString())

  const response = await fetch(`${API_BASE}/api/admin/users?${queryParams.toString()}`, {
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to fetch users')
  }
  return response.json()
},
async getAllLocations(params = {}) {
  const queryParams = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      queryParams.append(key, String(value))
    }
  })

  const response = await fetch(`${API_BASE}/api/admin/locations?${queryParams.toString()}`, {
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(errorData.message || 'Failed to fetch locations')
  }
  return response.json()
},

async getAdminLocation(id) {
  const response = await fetch(`${API_BASE}/api/admin/locations/${id}`, {
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const error = new Error(errorData.message || 'Failed to fetch location details')
    error.status = response.status
    throw error
  }
  return response.json()
},

async deleteUser(userId) {
  const response = await fetch(`${API_BASE}/api/admin/users/${userId}`, {
    method: 'DELETE',
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(errorData.message || 'Failed to delete user')
  }
  return response.json()
},

async getAllReports(page = 1, limit = 20, status = '') {
  const queryParams = new URLSearchParams()
  queryParams.append('page', page.toString())
  queryParams.append('limit', limit.toString())
  if (status) queryParams.append('status', status)

  const response = await fetch(`${API_BASE}/api/admin/reports?${queryParams.toString()}`, {
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to fetch reports')
  }
  return response.json()
},

async updateReportStatus(reportId, status) {
  const response = await fetch(`${API_BASE}/api/admin/reports/${reportId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify({ status }),
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to update report status')
  }
  return response.json()
},

async updateVerifiedContributor(userId, isVerified) {
  const response = await fetch(`${API_BASE}/api/admin/users/${userId}/verified-contributor`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify({ is_verified: isVerified }),
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to update verified contributor status')
  }
  return response.json()
},

async uploadLocationPhoto(locationId, file, userId) {
  const formData = new FormData()
  formData.append('photo', file)
  formData.append('user_id', userId.toString())

  const response = await fetch(`${API_BASE}/api/locations/${locationId}/photos`, {
    method: 'POST',
    headers: {
      ...authHeaders(),
    },
    body: formData,
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to upload photo')
  }
  return response.json()
},

async getLocationPhotos(locationId) {
  const response = await fetch(`${API_BASE}/api/locations/${locationId}`, {
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to fetch location photos')
  }
  const data = await response.json()
  return data.data.images || data.data.photos || []
},

async getExamplePhotos() {
  const response = await fetch(`${API_BASE}/api/admin/example-photos`, {
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to fetch example photos')
  }
  return response.json()
},

async uploadLocationImage(locationId, file, altText, client_request_id) {
  const formData = new FormData()
  formData.append('image', file)
  formData.append('alt_text', altText)
  if (client_request_id) formData.append('client_request_id', client_request_id)

  const response = await fetch(`${API_BASE}/api/locations/${locationId}/images`, {
    method: 'POST',
    headers: {
      ...authHeaders(),
    },
    body: formData,
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const error = new Error(errorData.message || 'Failed to upload image')
    error.status = response.status
    throw error
  }
  return response.json()
},

async getLocationImages(locationId) {
  const response = await fetch(`${API_BASE}/api/locations/${locationId}/images`, {
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to fetch images')
  }
  return response.json()
},

async deleteLocationImage(imageId) {
  const response = await fetch(`${API_BASE}/api/locations/images/${imageId}`, {
    method: 'DELETE',
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to delete image')
  }
  return response.json()
},

async getCategoryImages() {
  const response = await fetch(`${API_BASE}/api/locations/category-images`, {
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to fetch category images')
  }
  return response.json()
},

async uploadCategoryImage(featureType, file) {
  const formData = new FormData()
  formData.append('image', file)

  const response = await fetch(`${API_BASE}/api/admin/example-photos/${featureType}`, {
    method: 'PUT',
    headers: {
      ...authHeaders(),
    },
    body: formData,
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to upload category image')
  }
  return response.json()
},

async deleteCategoryImage(featureType) {
  const response = await fetch(`${API_BASE}/api/admin/example-photos/${featureType}`, {
    method: 'DELETE',
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to delete category image')
  }
  return response.json()
},

async deleteLocation(locationId) {
  const response = await fetch(`${API_BASE}/api/locations/${locationId}`, {
    method: 'DELETE',
    headers: { ...authHeaders() },
  })

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.message || 'Failed to delete location')
  }
  return response.json()
},
}

export async function clearApiCache() {
  if (typeof caches !== 'undefined') {
    try {
      const keys = await caches.keys()
      await Promise.all(
        keys.filter((key) => key.startsWith('accessmap-api-')).map((key) => caches.delete(key))
      )
    } catch (err) {
      // Ignore cache clearing errors
    }
  }
}

export default api
export { API_BASE }