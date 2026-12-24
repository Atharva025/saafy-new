/**
 * HARDENED API MODULE
 * Secure wrapper for JioSaavn API with:
 * - Rate limiting
 * - Input sanitization
 * - Response caching
 * - Request validation
 * - Error handling
 */

import {
    sanitizeSearchQuery,
    apiRateLimiter,
    validateApiResponse,
    validatePagination,
    securityLogger,
    SECURITY_CONFIG
} from './security'
import { encryptedGetItem, encryptedSetItem } from './encryption'

function getAuthHeaders() {
    const user = encryptedGetItem('saafy_user', null)
    if (user && user.accessToken) {
        return {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${user.accessToken}`
        }
    }
    return {
        'Content-Type': 'application/json'
    }
}

const BACKEND_URL = (import.meta.env.VITE_SAAFY_BACKEND_URL || '').replace(/\/+$/, '')

const backendUrl = (path) => `${BACKEND_URL}${path}`

/** The session can't be renewed: forget it and tell the UI, so it stops looking signed in. */
function expireSession() {
    if (!encryptedGetItem('saafy_user', null)) return
    encryptedSetItem('saafy_user', null)
    window.dispatchEvent(new Event('saafy-auth-expired'))
}

async function requestNewToken(staleToken) {
    const user = encryptedGetItem('saafy_user', null)
    if (!user) return false
    // Another tab may have renewed it while we were waiting for the lock.
    if (user.accessToken && user.accessToken !== staleToken) return true
    const res = await fetch(backendUrl('/api/users/refresh'), { method: 'POST', credentials: 'include' })
    if (res.status === 401) {
        expireSession()
        return false
    }
    const data = await res.json()
    if (!data.success || !data.accessToken) return false
    encryptedSetItem('saafy_user', { ...user, accessToken: data.accessToken })
    return true
}

let refreshing = null

/**
 * Refresh tokens are single-use: the server treats a second use as theft and
 * signs the user out everywhere. So only one refresh may run at a time, across
 * parallel requests and across tabs.
 */
function refreshSession(staleToken) {
    if (!refreshing) {
        const run = () => requestNewToken(staleToken)
        refreshing = (navigator.locks ? navigator.locks.request('saafy-token-refresh', run) : run())
            .finally(() => { refreshing = null })
    }
    return refreshing
}

export const authenticatedFetch = async (url, options = {}) => {
    const requestUrl = url.startsWith('/api/') ? backendUrl(url) : url
    const send = () => fetch(requestUrl, { ...options, headers: { ...getAuthHeaders(), ...options.headers } })
    const usedToken = encryptedGetItem('saafy_user', null)?.accessToken
    let response = await send()

    if (response.status === 401) {
        try {
            if (await refreshSession(usedToken)) response = await send()
        } catch (refreshErr) {
            console.error('Token refresh failed:', refreshErr)
        }
    }

    return response
}

const BASE_URL = import.meta.env.VITE_SAAFY_API_URL || 'https://saafy-api.atharva070720.workers.dev'

// ============================================================================
// RESPONSE CACHE
// ============================================================================

class ResponseCache {
    constructor(maxSize = 200, defaultTTL = 15 * 60 * 1000) { // 15 min default TTL, 200 max items
        this.cache = new Map()
        this.maxSize = maxSize
        this.defaultTTL = defaultTTL
    }

    generateKey(endpoint, params = {}) {
        return `${endpoint}:${JSON.stringify(params)}`
    }

    get(key) {
        const entry = this.cache.get(key)
        if (!entry) return null

        if (Date.now() > entry.expires) {
            this.cache.delete(key)
            return null
        }

        return entry.data
    }

    set(key, data, ttl = this.defaultTTL) {
        // Evict oldest entries if cache is full
        if (this.cache.size >= this.maxSize) {
            const oldestKey = this.cache.keys().next().value
            this.cache.delete(oldestKey)
        }

        this.cache.set(key, {
            data,
            expires: Date.now() + ttl,
            timestamp: Date.now()
        })
    }

    invalidate(pattern) {
        for (const key of this.cache.keys()) {
            if (key.includes(pattern)) {
                this.cache.delete(key)
            }
        }
    }

    clear() {
        this.cache.clear()
    }

    getStats() {
        return {
            size: this.cache.size,
            maxSize: this.maxSize
        }
    }
}

const responseCache = new ResponseCache()

// ============================================================================
// API ERROR CLASS
// ============================================================================

class APIError extends Error {
    constructor(message, status, code = 'UNKNOWN_ERROR') {
        super(message)
        this.name = 'APIError'
        this.status = status
        this.code = code
        this.timestamp = Date.now()
    }

    toJSON() {
        return {
            name: this.name,
            message: this.message,
            status: this.status,
            code: this.code
        }
    }
}

// Error codes for better error handling
const API_ERROR_CODES = Object.freeze({
    NETWORK_ERROR: 'NETWORK_ERROR',
    RATE_LIMITED: 'RATE_LIMITED',
    INVALID_INPUT: 'INVALID_INPUT',
    NOT_FOUND: 'NOT_FOUND',
    SERVER_ERROR: 'SERVER_ERROR',
    PARSE_ERROR: 'PARSE_ERROR',
    VALIDATION_ERROR: 'VALIDATION_ERROR'
})

// ============================================================================
// REQUEST UTILITIES
// ============================================================================

/**
 * Handle API response with validation
 */
const handleResponse = async (response) => {
    if (!response.ok) {
        let errorMessage = `HTTP Error: ${response.status}`
        let errorCode = API_ERROR_CODES.SERVER_ERROR

        if (response.status === 404) {
            errorCode = API_ERROR_CODES.NOT_FOUND
            errorMessage = 'Resource not found'
        } else if (response.status === 429) {
            errorCode = API_ERROR_CODES.RATE_LIMITED
            errorMessage = 'Too many requests. Please slow down.'
        } else if (response.status >= 500) {
            errorMessage = 'Server error. Please try again later.'
        }

        try {
            const errorData = await response.json()
            errorMessage = errorData.message || errorMessage
        } catch { }

        throw new APIError(errorMessage, response.status, errorCode)
    }

    try {
        const data = await response.json()

        // Validate response structure
        if (!validateApiResponse(data)) {
            securityLogger.warn('Invalid API response structure', { response: data })
        }

        return data
    } catch (error) {
        throw new APIError('Failed to parse response', 0, API_ERROR_CODES.PARSE_ERROR)
    }
}

/**
 * Make API call with rate limiting and caching
 */
const apiCall = async (endpoint, options = {}) => {
    const {
        useCache = true,
        cacheTTL = 5 * 60 * 1000,
        skipRateLimit = false
    } = options

    // Check cache first
    if (useCache) {
        const cached = responseCache.get(endpoint)
        if (cached) {
            return cached
        }
    }

    // Apply rate limiting
    if (!skipRateLimit) {
        try {
            await apiRateLimiter.acquire()
        } catch (error) {
            throw new APIError(
                'Rate limit exceeded. Please wait.',
                429,
                API_ERROR_CODES.RATE_LIMITED
            )
        }
    }

    try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 15000) // 15s timeout

        const proxyUrl = backendUrl(`/api/saavn/proxy?path=${encodeURIComponent(endpoint)}`)
        const response = await fetch(proxyUrl, {
            signal: controller.signal,
            headers: {
                'Accept': 'application/json'
            }
        })

        clearTimeout(timeoutId)

        const data = await handleResponse(response)

        // Cache successful responses
        if (useCache && data.success) {
            responseCache.set(endpoint, data, cacheTTL)
        }

        return data
    } catch (error) {
        if (error.name === 'AbortError') {
            throw new APIError('Request timeout', 0, API_ERROR_CODES.NETWORK_ERROR)
        }
        if (error instanceof APIError) {
            throw error
        }
        throw new APIError('Network error occurred', 0, API_ERROR_CODES.NETWORK_ERROR)
    }
}

// ============================================================================
// FORMAT UTILITIES
// ============================================================================

/**
 * Decode HTML entities in strings from API
 * Fixes issues like &quot; &amp; &lt; etc.
 */
function decodeHtmlEntities(str) {
    if (typeof str !== 'string') return str

    const entities = {
        '&quot;': '"',
        '&amp;': '&',
        '&lt;': '<',
        '&gt;': '>',
        '&#39;': "'",
        '&apos;': "'",
        '&#x27;': "'",
        '&nbsp;': ' ',
        '&#x2F;': '/',
        '&#039;': "'"
    }

    return str.replace(/&quot;|&amp;|&lt;|&gt;|&#39;|&apos;|&#x27;|&nbsp;|&#x2F;|&#039;/g,
        match => entities[match] || match
    )
}

/**
 * Format songs from API response with validation
 */
const formatSongs = (songs) => {
    if (!Array.isArray(songs)) return []

    return songs
        .filter(song => song && song.id) // Filter invalid songs
        .map(song => {
            let downloadUrl = null
            let downloadUrlArray = null

            if (song.downloadUrl && Array.isArray(song.downloadUrl) && song.downloadUrl.length > 0) {
                downloadUrlArray = song.downloadUrl
                // Find highest quality audio item robustly (by numeric bitrate comparison)
                let highestItem = song.downloadUrl[0]
                let highestBitrate = 0
                for (const item of song.downloadUrl) {
                    const qualityStr = item.quality || ''
                    const match = qualityStr.match(/(\d+)/)
                    if (match) {
                        const bitrate = parseInt(match[1], 10)
                        if (bitrate > highestBitrate) {
                            highestBitrate = bitrate
                            highestItem = item
                        }
                    }
                }
                downloadUrl = highestItem?.url || highestItem?.link || null
            } else {
                downloadUrl = song.download_url ||
                    song.downloadLink ||
                    song.streamUrl ||
                    song.previewUrl ||
                    (song.media?.url) ||
                    null
            }

            return {
                id: String(song.id), // Ensure ID is string
                name: decodeHtmlEntities(String(song.name || song.title || 'Unknown')),
                title: decodeHtmlEntities(String(song.title || song.name || 'Unknown')),
                primaryArtists: decodeHtmlEntities(song.primaryArtists || (song.artists?.primary ?
                    song.artists.primary.map(a => a.name).join(', ') : 'Unknown Artist')),
                artists: song.artists?.primary
                    ? song.artists.primary.map(artist => ({
                        id: String(artist.id || ''),
                        name: decodeHtmlEntities(String(artist.name || 'Unknown')),
                        url: artist.url || '',
                        // Use highest available quality: API returns [0]=50x50, [1]=150x150, [2]=500x500
                        image: artist.image?.[2]?.url || artist.image?.[1]?.url || artist.image?.[0]?.url || ''
                    }))
                    : song.primaryArtists
                        ? song.primaryArtists.split(',').map(name => ({ name: decodeHtmlEntities(name.trim()) }))
                        : [{ name: 'Unknown Artist' }],
                album: {
                    name: decodeHtmlEntities(String(song.album?.name || song.album || 'Unknown Album')),
                    id: song.album?.id || null,
                    url: song.album?.url || null
                },
                image: song.image ? [
                    { link: song.image[0]?.url || song.image[0]?.link || '' },
                    { link: song.image[1]?.url || song.image[1]?.link || '' },
                    { link: song.image[2]?.url || song.image[2]?.link || '' }
                ] : [{ link: '' }, { link: '' }, { link: '' }],
                duration: Number(song.duration) || 0,
                download_url: downloadUrl,
                downloadUrl: downloadUrlArray || song.downloadUrl,
                year: song.year || null,
                playCount: song.playCount || null,
                hasLyrics: Boolean(song.hasLyrics),
                language: song.language || null,
                url: song.url || null
            }
        })
}

/**
 * Format artists from API response
 */
const formatArtists = (artists) => {
    if (!Array.isArray(artists)) return []

    return artists
        .filter(artist => artist && artist.id)
        .map(artist => ({
            id: String(artist.id),
            name: String(artist.name || 'Unknown Artist'),
            role: artist.role || 'Artist',
            image: artist.image ? artist.image.map(img => ({
                quality: img.quality || '',
                url: img.url || ''
            })) : [],
            type: artist.type || 'artist',
            url: artist.url || '',
            followerCount: artist.followerCount || null,
            bio: artist.bio || null,
            dominantLanguage: artist.dominantLanguage || null,
            dominantType: artist.dominantType || null
        }))
}

// ============================================================================
// PUBLIC API FUNCTIONS
// ============================================================================

/**
 * Global search - songs, albums, artists, playlists
 */
export const searchAll = async (query) => {
    const sanitizedQuery = sanitizeSearchQuery(query)
    if (!sanitizedQuery) {
        return { success: false, data: null, error: 'Invalid search query' }
    }

    return apiCall(`/api/search?query=${encodeURIComponent(sanitizedQuery)}`)
}

/**
 * Search songs with pagination
 */
export const searchSongs = async (query, page = 0, limit = 10) => {
    const sanitizedQuery = sanitizeSearchQuery(query)
    if (!sanitizedQuery) {
        return { success: false, data: { results: [] }, error: 'Invalid search query' }
    }

    const { page: validPage, limit: validLimit } = validatePagination(page, limit)

    const data = await apiCall(
        `/api/search/songs?query=${encodeURIComponent(sanitizedQuery)}&page=${validPage}&limit=${validLimit}`
    )

    if (data.data?.results) {
        data.data.results = formatSongs(data.data.results)
    }

    return data
}

/**
 * Search albums
 */
export const searchAlbums = async (query, page = 0, limit = 10) => {
    const sanitizedQuery = sanitizeSearchQuery(query)
    if (!sanitizedQuery) {
        return { success: false, data: { results: [] }, error: 'Invalid search query' }
    }

    const { page: validPage, limit: validLimit } = validatePagination(page, limit)

    return apiCall(
        `/api/search/albums?query=${encodeURIComponent(sanitizedQuery)}&page=${validPage}&limit=${validLimit}`
    )
}

/**
 * Search artists
 */
export const searchArtists = async (query, page = 0, limit = 10) => {
    const sanitizedQuery = sanitizeSearchQuery(query)
    if (!sanitizedQuery) {
        return { success: false, data: { results: [] }, error: 'Invalid search query' }
    }

    const { page: validPage, limit: validLimit } = validatePagination(page, limit)

    const data = await apiCall(
        `/api/search/artists?query=${encodeURIComponent(sanitizedQuery)}&page=${validPage}&limit=${validLimit}`
    )

    if (data.data?.results) {
        data.data.results = formatArtists(data.data.results)
    }

    return data
}

/**
 * Search playlists
 */
export const searchPlaylists = async (query, page = 0, limit = 10) => {
    const sanitizedQuery = sanitizeSearchQuery(query)
    if (!sanitizedQuery) {
        return { success: false, data: { results: [] }, error: 'Invalid search query' }
    }

    const { page: validPage, limit: validLimit } = validatePagination(page, limit)

    return apiCall(
        `/api/search/playlists?query=${encodeURIComponent(sanitizedQuery)}&page=${validPage}&limit=${validLimit}`
    )
}

/**
 * Get song by ID
 */
export const getSong = async (id) => {
    if (!id || typeof id !== 'string') {
        return { success: false, data: null, error: 'Invalid song ID' }
    }

    // Sanitize ID - only allow alphanumeric and common safe chars
    const sanitizedId = id.replace(/[^a-zA-Z0-9_-]/g, '')
    if (!sanitizedId) {
        return { success: false, data: null, error: 'Invalid song ID' }
    }

    const data = await apiCall(`/api/songs/${sanitizedId}`, { cacheTTL: 10 * 60 * 1000 })

    if (data.data) {
        if (Array.isArray(data.data) && data.data.length > 0) {
            data.data = formatSongs([data.data[0]])[0]
        } else if (!Array.isArray(data.data)) {
            data.data = formatSongs([data.data])[0]
        }
    }

    return data
}

/**
 * Get album by ID
 */
export const getAlbum = async (id) => {
    if (!id) {
        return { success: false, data: null, error: 'Invalid album ID' }
    }

    const sanitizedId = String(id).replace(/[^a-zA-Z0-9_-]/g, '')
    return apiCall(`/api/albums?id=${sanitizedId}`, { cacheTTL: 10 * 60 * 1000 })
}

/**
 * Get artist by ID
 */
export const getArtist = async (id) => {
    if (!id) {
        return { success: false, data: null, error: 'Invalid artist ID' }
    }

    const sanitizedId = String(id).replace(/[^a-zA-Z0-9_-]/g, '')
    return apiCall(`/api/artists/${sanitizedId}`, { cacheTTL: 10 * 60 * 1000 })
}

/**
 * Get artist's songs
 */
export const getArtistSongs = async (artistId, page = 0, sortBy = 'popularity', sortOrder = 'desc') => {
    if (!artistId) {
        return { success: false, data: { songs: [] }, error: 'Invalid artist ID' }
    }

    const sanitizedId = String(artistId).replace(/[^a-zA-Z0-9_-]/g, '')
    const { page: validPage } = validatePagination(page, 10)

    // Validate sort options
    const validSortBy = ['popularity', 'latest', 'alphabetical'].includes(sortBy)
        ? sortBy
        : 'popularity'
    const validSortOrder = ['asc', 'desc'].includes(sortOrder)
        ? sortOrder
        : 'desc'

    const data = await apiCall(
        `/api/artists/${sanitizedId}/songs?page=${validPage}&sortBy=${validSortBy}&sortOrder=${validSortOrder}`
    )

    if (data.data?.songs) {
        data.data.songs = formatSongs(data.data.songs)
    } else if (data.data?.results) {
        data.data.results = formatSongs(data.data.results)
    }

    return data
}

/** What artists released in the last three months: { success, releases: { artistId: [release] } }. Ten artists at most. */
export const getReleases = async (artistIds) => {
    const response = await fetch(backendUrl(`/api/releases?artists=${artistIds.map(encodeURIComponent).join(',')}`))
    return response.json()
}

/**
 * Get playlist by ID
 */
export const getPlaylist = async (id) => {
    if (!id) {
        return { success: false, data: null, error: 'Invalid playlist ID' }
    }

    const sanitizedId = String(id).replace(/[^a-zA-Z0-9_-]/g, '')
    return apiCall(`/api/playlists?id=${sanitizedId}&limit=100`, { cacheTTL: 5 * 60 * 1000 })
}

/**
 * Get song suggestions for infinite playback
 */
export const getSongSuggestions = async (songId, limit = 10) => {
    if (!songId) {
        return { success: false, data: [], error: 'Invalid song ID' }
    }

    const sanitizedId = String(songId).replace(/[^a-zA-Z0-9_-]/g, '')
    const validLimit = Math.min(50, Math.max(1, Number(limit) || 10))

    const data = await apiCall(
        `/api/songs/${sanitizedId}/suggestions?limit=${validLimit}`
    )

    if (data.data && Array.isArray(data.data)) {
        data.data = formatSongs(data.data)
    }

    return data
}

// ============================================================================
// RECOMMENDATION SYSTEM API
// ============================================================================

const RECOMMENDER_BASE_URL = 'https://atharva025-saafy-music-recommender.hf.space/api'

/**
 * Add song to vector database for recommendations
 */
export const addSongToRecommender = async (songName, artist) => {
    try {
        if (!songName || !artist) {
            console.warn('⚠️ addSongToRecommender: Missing required parameters', { songName, artist })
            return { success: false, error: 'Song name and artist are required' }
        }

        // Use POST request with query parameters (as per HuggingFace deployment)
        const params = new URLSearchParams({
            song_name: songName,
            artist: artist
        })

        const url = `${RECOMMENDER_BASE_URL}/add-song?${params}`
        if (import.meta.env.DEV) {
            console.log('📤 API Call: Adding song to recommender (POST):', url)
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
            },
        })

        if (import.meta.env.DEV) {
            console.log('📥 Response status:', response.status, response.statusText)
        }

        if (!response.ok) {
            const errorText = await response.text()
            if (import.meta.env.DEV) {
                console.error('❌ API Error response:', errorText)
            }
            return {
                success: false,
                error: `Failed to add song: ${response.statusText}`,
                status: response.status
            }
        }

        const data = await response.json()
        if (import.meta.env.DEV) {
            console.log('✅ Song added successfully:', data)
        }
        return { success: true, data, status: response.status }
    } catch (error) {
        if (import.meta.env.DEV) {
            console.error('❌ Error in addSongToRecommender:', error)
        }
        return { success: false, error: error.message, status: 0 }
    }
}

/**
 * Get song recommendations based on song ID
 */
export const getRecommendations = async (songId, limit = 10) => {
    try {
        if (!songId) {
            console.warn('⚠️ getRecommendations: Missing song ID')
            return { success: false, recommendations: [], error: 'Song ID is required' }
        }

        const sanitizedId = String(songId).replace(/[^a-zA-Z0-9_-]/g, '')
        const validLimit = Math.min(50, Math.max(1, Number(limit) || 10))

        const url = `${RECOMMENDER_BASE_URL}/recommend/${sanitizedId}?limit=${validLimit}`
        if (import.meta.env.DEV) {
            console.log('🔍 API Call: Fetching recommendations:', url)
        }

        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
            },
        })

        if (import.meta.env.DEV) {
            console.log('📥 Response status:', response.status, response.statusText)
        }

        if (!response.ok) {
            let errorDetail = response.statusText
            try {
                const errorText = await response.text()
                const errorJson = JSON.parse(errorText)
                errorDetail = errorJson.detail || errorJson.message || errorText
            } catch (e) {
                // If parsing fails, use statusText
            }
            if (import.meta.env.DEV) {
                console.warn('⚠️ Song not in recommendations database:', sanitizedId)
            }
            // Return graceful failure instead of throwing
            return { success: false, recommendations: [], error: errorDetail }
        }

        const data = await response.json()
        if (import.meta.env.DEV) {
            console.log('✅ Recommendations received:', data.count, 'songs')
        }

        if (data.success && data.recommendations) {
            return {
                success: true,
                query_song: data.query_song,
                recommendations: data.recommendations,
                count: data.count
            }
        }

        console.warn('⚠️ Invalid response format:', data)
        return { success: false, recommendations: [], error: 'Invalid response format' }
    } catch (error) {
        console.error('❌ Error in getRecommendations:', error)
        return { success: false, recommendations: [], error: error.message }
    }
}
// ============================================================================
// USER API
// ============================================================================

/**
 * Register a new user
 */
export const registerUser = async (username, email, password) => {
    try {
        const response = await fetch(backendUrl('/api/users/register'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ username, email, password })
        })
        const data = await response.json()
        return data
    } catch (error) {
        console.error('Error registering user:', error)
        return { success: false, error: error.message || 'Registration failed' }
    }
}

/**
 * Login user
 */
export const loginUser = async (emailOrUsername, password) => {
    try {
        const response = await fetch(backendUrl('/api/users/login'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ emailOrUsername, password })
        })
        const data = await response.json()
        // The token arrives beside the user; callers store only the user, so keep them together.
        if (data.success && data.user && data.accessToken) data.user.accessToken = data.accessToken
        return data
    } catch (error) {
        console.error('Error logging in:', error)
        return { success: false, error: error.message || 'Login failed' }
    }
}


// ============================================================================
// UTILITY EXPORTS
// ============================================================================

export { formatSongs, formatArtists, responseCache, APIError, API_ERROR_CODES }

// Cache management utilities
export const clearCache = () => responseCache.clear()
export const getCacheStats = () => responseCache.getStats()
export const getRateLimitStatus = () => apiRateLimiter.getStatus()

/**
 * Sync active player session for cross-device hand-off
 */
export const syncSession = async (userId, currentSong, progressSeconds, isPlaying, queue) => {
    try {
        const response = await authenticatedFetch('/api/sessions/sync', {
            method: 'POST',
            body: JSON.stringify({ userId, currentSong, progressSeconds, isPlaying, queue })
        })
        return await response.json()
    } catch (error) {
        console.error('Error syncing session:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Get active session for user
 */
export const getActiveSession = async (userId) => {
    try {
        const response = await authenticatedFetch(`/api/sessions/status?userId=${userId}`)
        return await response.json()
    } catch (error) {
        console.error('Error getting session status:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Add collaborator to playlist
 */
export const addCollaborator = async (playlistId, ownerId, collaboratorName) => {
    try {
        const response = await authenticatedFetch('/api/playlists/add-collaborator', {
            method: 'POST',
            body: JSON.stringify({ userId: ownerId, playlistId, collaboratorName })
        })
        return await response.json()
    } catch (error) {
        console.error('Error adding collaborator:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Remove collaborator from playlist
 */
export const removeCollaborator = async (playlistId, ownerId, collaboratorId) => {
    try {
        const response = await authenticatedFetch('/api/playlists/remove-collaborator', {
            method: 'POST',
            body: JSON.stringify({ userId: ownerId, playlistId, collaboratorId })
        })
        return await response.json()
    } catch (error) {
        console.error('Error removing collaborator:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Log song play for listening analytics
 */
export const trackPlay = async (userId, songId, songName, artistName, duration, song) => {
    try {
        const response = await authenticatedFetch('/api/analytics/track', {
            method: 'POST',
            body: JSON.stringify({ userId, songId, songName, artistName, duration, song })
        })
        return await response.json()
    } catch (error) {
        console.error('Error tracking play:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Fetch user listening analytics summary (Wrapped stats)
 */
export const getListeningAnalytics = async (userId, timeRange = 'all') => {
    try {
        const response = await authenticatedFetch(`/api/analytics/summary?userId=${userId}&timeRange=${timeRange}`)
        return await response.json()
    } catch (error) {
        console.error('Error getting analytics summary:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Add song to user favorites (Liked Songs)
 */
export const addFavorite = async (userId, song) => {
    try {
        const response = await authenticatedFetch('/api/users/favorites/add', {
            method: 'POST',
            body: JSON.stringify({ userId, song })
        })
        return await response.json()
    } catch (error) {
        console.error('Error adding favorite:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Remove song from user favorites (Liked Songs)
 */
export const removeFavorite = async (userId, songId) => {
    try {
        const response = await authenticatedFetch('/api/users/favorites/remove', {
            method: 'POST',
            body: JSON.stringify({ userId, songId })
        })
        return await response.json()
    } catch (error) {
        console.error('Error removing favorite:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Fetch all user favorites (Liked Songs)
 */
export const getFavorites = async (userId) => {
    try {
        const response = await authenticatedFetch(`/api/users/favorites?userId=${userId}`)
        return await response.json()
    } catch (error) {
        console.error('Error fetching favorites:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Update User Profile details
 */
export const updateUserProfile = async (userId, { displayName, bio, avatarColor }) => {
    try {
        const response = await authenticatedFetch('/api/users/update-profile', {
            method: 'POST',
            body: JSON.stringify({ userId, displayName, bio, avatarColor })
        })
        return await response.json()
    } catch (error) {
        console.error('Error updating user profile:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Sync user settings to Cloud
 */
export const syncCloudSettings = async (userId, settings, customEqPresets) => {
    try {
        const response = await authenticatedFetch('/api/users/settings/sync', {
            method: 'POST',
            body: JSON.stringify({ userId, settings, customEqPresets })
        })
        return await response.json()
    } catch (error) {
        console.error('Error syncing cloud settings:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Fetch cloud-saved user settings
 */
export const getCloudSettings = async (userId) => {
    try {
        const response = await authenticatedFetch(`/api/users/settings?userId=${userId}`)
        return await response.json()
    } catch (error) {
        console.error('Error fetching cloud settings:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Fetch database-backed recently played history
 */
export const getListeningHistoryFromDb = async (userId) => {
    try {
        const response = await authenticatedFetch(`/api/analytics/history?userId=${userId}`)
        return await response.json()
    } catch (error) {
        console.error('Error fetching listening history from db:', error)
        return { success: false, error: error.message }
    }
}


/** Save a new song order for a playlist (songIds in the order wanted). */
export const reorderPlaylist = async (userId, playlistId, songIds) => {
  try {
    const response = await authenticatedFetch('/api/playlists/reorder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, playlistId, songIds })
    })
    return await response.json()
  } catch (error) {
    return { success: false, error: error.message }
  }
}

/** Read a playlist its owner made public (no sign-in needed). */
export const getSharedPlaylist = async (id) => {
  try {
    const response = await fetch(backendUrl(`/api/playlists/shared?id=${encodeURIComponent(id)}`))
    return await response.json()
  } catch (error) {
    return { success: false, error: error.message }
  }
}
