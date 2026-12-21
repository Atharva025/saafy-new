import mongoose from 'mongoose'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import bcrypt from 'bcryptjs'
import { runAgent, cleanHistory, AgentError } from './agent.js'
import { listener } from './listener.js'
import { cleanPreferences, MAX_NOTES } from './preferences.js'

// Load .env manually to ensure environment variables are present
try {
  const envPath = path.resolve(process.cwd(), '.env')
  if (fs.existsSync(envPath)) {
    const envConfig = fs.readFileSync(envPath, 'utf8')
    envConfig.split('\n').forEach(line => {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/)
      if (match) {
        const key = match[1]
        let val = match[2] || ''
        val = val.trim().replace(/(^['"]|['"]$)/g, '')
        process.env[key] = val
      }
    })
  }
} catch (e) {
  console.warn("Failed to load .env file manually:", e)
}

// JWT secret: never fall back to a known value. In production a missing/short
// secret is fatal; in local dev we use a random per-process secret (sessions
// reset whenever the dev server restarts).
let JWT_SECRET = process.env.JWT_SECRET
// Reported per request instead of thrown: a throw at import crashes the whole
// serverless function and hides which setting is missing.
let configError = null
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
    configError = 'Server is not configured: set JWT_SECRET (32+ random characters) in the hosting environment variables.'
    console.error(configError)
  } else {
  console.warn('[SECURITY] JWT_SECRET missing or shorter than 32 chars; using a random ephemeral secret for this dev session.')
  JWT_SECRET = crypto.randomBytes(48).toString('hex')
  }
}

// Custom JWT sign and verify helpers using Node's crypto.
// Every token carries a `typ` claim ('access' | 'refresh') so a refresh token
// can never be used as an access token and vice versa.
function signToken(payload, expiresInSeconds, typ = 'access') {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds
  const body = Buffer.from(JSON.stringify({ ...payload, typ, exp, jti: crypto.randomUUID() })).toString('base64url')
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url')
  return `${header}.${body}.${signature}`
}

function verifyToken(token, expectedTyp = 'access') {
  if (!token) return null
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const [header, body, signature] = parts
    const expectedSignature = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url')
    const a = Buffer.from(signature)
    const b = Buffer.from(expectedSignature)
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    if (payload.typ !== expectedTyp) return null
    if (Math.floor(Date.now() / 1000) > payload.exp) return null // Expired
    return payload
  } catch (err) {
    return null
  }
}

// Cookie parser utility
/** Cookie flags for the refresh token. The desktop app's window is a different site from the server,
 *  so its cookie must be SameSite=None (which browsers only accept with Secure). */
function cookieFlags(req) {
  const prod = process.env.NODE_ENV === 'production'
  const fromDesktop = /^(https?|tauri):\/\/tauri\.localhost$|^tauri:\/\/localhost$/.test(req.headers.origin || '')
  if (prod && fromDesktop) return 'SameSite=None; Secure'
  return `SameSite=Lax${prod ? '; Secure' : ''}`
}

function parseCookies(req) {
  const list = {}
  const rc = req.headers.cookie
  if (rc) {
    rc.split(';').forEach(cookie => {
      const parts = cookie.split('=')
      list[parts.shift().trim()] = decodeURI(parts.join('='))
    })
  }
  return list
}

// RefreshToken Schema
const refreshTokenSchema = new mongoose.Schema({
  token: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  expiresAt: { type: Date, required: true }
})

// TTL index to automatically delete expired refresh tokens
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

try {
  if (mongoose.models.RefreshToken) {
    delete mongoose.models.RefreshToken
  }
  mongoose.deleteModel('RefreshToken')
} catch (e) {}

export const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema, 'refreshtokens')

// RateLimit Schema
const rateLimitSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  points: { type: Number, default: 0 },
  lastRequest: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now }
})

// TTL index to automatically delete rate limit records after 60 seconds
rateLimitSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 })

try {
  if (mongoose.models.RateLimit) {
    delete mongoose.models.RateLimit
  }
  mongoose.deleteModel('RateLimit')
} catch (e) {}

export const RateLimit = mongoose.model('RateLimit', rateLimitSchema, 'ratelimits')

// Custom rate limiter
async function rateLimiter(req, res, key, limit = 5, windowSecs = 60) {
  const now = Date.now()
  let record = await RateLimit.findOne({ key })
  if (record) {
    if (record.points >= limit) {
      const waitTime = Math.ceil((record.lastRequest.getTime() + windowSecs * 1000 - now) / 1000)
      if (waitTime > 0) {
        return false
      } else {
        record.points = 1
        record.lastRequest = new Date()
        record.createdAt = new Date()
        await record.save()
        return true
      }
    }
    record.points += 1
    record.lastRequest = new Date()
    await record.save()
    return true
  } else {
    record = new RateLimit({ key, points: 1, lastRequest: new Date(), createdAt: new Date() })
    await record.save()
    return true
  }
}

// Schema Validator (Zod/Joi alternative)
function validateSchema(data, schema) {
  const errors = []
  for (const [key, rules] of Object.entries(schema)) {
    const val = data[key]
    
    // Required check
    if (rules.required && (val === undefined || val === null || val === '')) {
      errors.push(`Field '${key}' is required`)
      continue
    }

    // Optional check
    if (val !== undefined && val !== null && val !== '') {
      // Type check
      if (rules.type) {
        if (rules.type === 'array' && !Array.isArray(val)) {
          errors.push(`Field '${key}' must be an array`)
        } else if (rules.type === 'object' && (typeof val !== 'object' || Array.isArray(val))) {
          errors.push(`Field '${key}' must be an object`)
        } else if (rules.type !== 'array' && rules.type !== 'object' && typeof val !== rules.type) {
          errors.push(`Field '${key}' must be of type '${rules.type}'`)
        }
      }

      // String rules
      if (typeof val === 'string') {
        if (rules.min && val.length < rules.min) {
          errors.push(`Field '${key}' must be at least ${rules.min} characters`)
        }
        if (rules.max && val.length > rules.max) {
          errors.push(`Field '${key}' must be at most ${rules.max} characters`)
        }
        if (rules.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
          errors.push(`Field '${key}' must be a valid email address`)
        }
        if (rules.regex && !rules.regex.test(val)) {
          errors.push(`Field '${key}' format is invalid`)
        }
      }

      // Number rules
      if (typeof val === 'number') {
        if (rules.minVal !== undefined && val < rules.minVal) {
          errors.push(`Field '${key}' must be at least ${rules.minVal}`)
        }
        if (rules.maxVal !== undefined && val > rules.maxVal) {
          errors.push(`Field '${key}' must be at most ${rules.maxVal}`)
        }
      }
    }
  }
  return errors.length > 0 ? errors.join('; ') : null
}

const MONGODB_URI = process.env.MONGODB_URI

export async function connectToDatabase() {
  if (mongoose.connection.readyState === 1) {
    return
  }

  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI is not defined in the environment variables.")
  }

  // If already connecting, wait for it to complete
  if (mongoose.connection.readyState === 2) {
    await new Promise((resolve) => {
      const interval = setInterval(() => {
        if (mongoose.connection.readyState !== 2) {
          clearInterval(interval)
          resolve()
        }
      }, 50)
    })
    if (mongoose.connection.readyState === 1) return
  }

  console.log("Connecting to MongoDB...")
  await mongoose.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 5000, // Fail fast after 5s instead of hanging
  })
  console.log("Connected to MongoDB successfully!")
  try {
    const UserModel = mongoose.models.User || mongoose.model('User', userSchema, 'users')
    const result = await UserModel.updateMany(
      { isVerified: { $exists: false } },
      { $set: { isVerified: true } }
    )
    if (result.modifiedCount > 0) {
      console.log(`[MIGRATION] Marked ${result.modifiedCount} existing users as verified.`)
    }
  } catch (err) {
    console.warn("Failed to run verified status migration:", err.message)
  }
}

// User Schema
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  password: { type: String, required: true },
  displayName: { type: String, trim: true },
  bio: { type: String, trim: true },
  avatarColor: { type: String, default: 'linear-gradient(135deg, #FF512F 0%, #DD2476 100%)' },
  settings: { type: mongoose.Schema.Types.Mixed, default: {} },
  customEqPresets: [{
    name: { type: String, required: true },
    gains: [{ type: Number, required: true }]
  }],
  isVerified: { type: Boolean, default: false },
  verificationToken: { type: String },
  resetPasswordToken: { type: String },
  resetPasswordExpires: { type: Date },
  createdAt: { type: Date, default: Date.now }
})

// Hash password before saving
userSchema.pre('save', async function() {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, 10)
})

userSchema.methods.comparePassword = async function(candidatePassword) {
  if (!this.password) return false

  // Check if it is a bcrypt hash
  if (this.password.startsWith('$2a$') || this.password.startsWith('$2b$') || this.password.startsWith('$2y$')) {
    try {
      return bcrypt.compareSync(candidatePassword, this.password)
    } catch (e) {
      console.error('Bcrypt comparison error:', e)
      return false
    }
  }

  if (!this.password.includes(':')) {
    return candidatePassword === this.password
  }
  const [salt, hash] = this.password.split(':')
  const verifyHash = crypto.pbkdf2Sync(candidatePassword, salt, 1000, 64, 'sha512').toString('hex')
  return hash === verifyHash
}

// Clear cached model to prevent stale schemas when Vite reloads config in the same process
try {
  if (mongoose.models.User) {
    delete mongoose.models.User
  }
  mongoose.deleteModel('User')
} catch (e) {}

export const User = mongoose.model('User', userSchema, 'users')

// Playlist Schema
const playlistSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  collaborators: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  name: { type: String, required: true },
  image: { type: String }, // Optimized Base64 JPEG string
  description: { type: String, default: '' },
  isPublic: { type: Boolean, default: false },
  songs: [{
    id: { type: String, required: true },
    name: { type: String, required: true },
    primaryArtists: { type: String },
    image: { type: String },
    duration: { type: Number },
    album: { type: String },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    addedAt: { type: Date, default: Date.now }
  }],
  createdAt: { type: Date, default: Date.now }
})

// Clear cached Playlist model
try {
  if (mongoose.models.Playlist) {
    delete mongoose.models.Playlist
  }
  mongoose.deleteModel('Playlist')
} catch (e) {}

export const Playlist = mongoose.model('Playlist', playlistSchema, 'playlists')

// ActiveSession Schema
const activeSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  currentSong: { type: Object },
  progressSeconds: { type: Number, default: 0 },
  isPlaying: { type: Boolean, default: false },
  queue: { type: Array, default: [] },
  lastActive: { type: Date, default: Date.now }
})

try {
  if (mongoose.models.ActiveSession) {
    delete mongoose.models.ActiveSession
  }
  mongoose.deleteModel('ActiveSession')
} catch (e) {}

export const ActiveSession = mongoose.model('ActiveSession', activeSessionSchema, 'activesessions')

// PlayLog Schema
const playLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  songId: { type: String, required: true },
  songName: { type: String, required: true },
  artistName: { type: String, required: true },
  duration: { type: Number },
  song: { type: mongoose.Schema.Types.Mixed },
  playedAt: { type: Date, default: Date.now }
})

playLogSchema.index({ userId: 1, playedAt: -1 })

try {
  if (mongoose.models.PlayLog) {
    delete mongoose.models.PlayLog
  }
  mongoose.deleteModel('PlayLog')
} catch (e) {}

export const PlayLog = mongoose.model('PlayLog', playLogSchema, 'playlogs')

// Favorite Schema
const favoriteSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  song: {
    id: { type: String, required: true },
    name: { type: String, required: true },
    primaryArtists: { type: String },
    image: { type: String },
    duration: { type: Number },
    album: { type: String },
  },
  createdAt: { type: Date, default: Date.now }
})

// Unique index to prevent duplicate favorites per user
favoriteSchema.index({ userId: 1, 'song.id': 1 }, { unique: true })

try {
  if (mongoose.models.Favorite) {
    delete mongoose.models.Favorite
  }
  mongoose.deleteModel('Favorite')
} catch (e) {}

export const Favorite = mongoose.model('Favorite', favoriteSchema, 'favorites')

// SaavnCache Schema
const saavnCacheSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  data: { type: mongoose.Schema.Types.Mixed, required: true },
  createdAt: { type: Date, default: Date.now }
})

// TTL index to automatically delete cache entries after 15 minutes (900 seconds)
saavnCacheSchema.index({ createdAt: 1 }, { expireAfterSeconds: 900 })

try {
  if (mongoose.models.SaavnCache) {
    delete mongoose.models.SaavnCache
  }
  mongoose.deleteModel('SaavnCache')
} catch (e) {}

export const SaavnCache = mongoose.model('SaavnCache', saavnCacheSchema, 'saavncaches')

// Body parser helper
const MAX_BODY_BYTES = 8 * 1024 * 1024 // playlist covers are sent as base64
async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    let size = 0
    req.on('data', chunk => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Request body too large'))
        req.destroy()
        return
      }
      body += chunk
    })
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body || '{}')
        resolve(parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {})
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
}

// Origins allowed to call the API with credentials. Extend via ALLOWED_ORIGINS
// (comma-separated). Same-origin requests need no CORS headers at all.
const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  // the desktop app's window
  'http://tauri.localhost',
  'tauri://localhost',
  'https://tauri.localhost',
  ...(process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)
])

// Only these upstream JioSaavn paths may be proxied.
const SAAVN_PATH_ALLOWLIST = /^\/api\/(search(\/(songs|artists|albums|playlists))?|songs(\/[\w-]+(\/suggestions)?)?|artists(\/[\w-]+(\/(songs|albums))?)?|albums|playlists|modules)(\?[\w%&=.,+\-~*!()':]*)?$/
const SPOTIFY_IMAGE_HOSTS = /^(i\.scdn\.co|mosaic\.scdn\.co|image-cdn-[\w-]+\.spotifycdn\.com|image-cdn\.spotifycdn\.com|[\w-]+\.scdn\.co)$/

/** The part of a song a playlist keeps. */
const playlistSong = (song, userId) => ({
  id: String(song.id),
  name: song.name || song.title,
  primaryArtists: song.primaryArtists || '',
  image: (typeof song.image === 'string' && song.image) || song.image?.[2]?.link || song.image?.[2]?.url ||
    song.image?.[1]?.link || song.image?.[1]?.url ||
    song.image?.[0]?.link || song.image?.[0]?.url ||
    song.imageUrl || '',
  duration: Number(song.duration) || 0,
  album: song.album?.name || song.album || '',
  addedBy: userId,
  addedAt: new Date()
})

// JSON responder helper
const sendJson = (res, data, status = 200) => {
  res.setHeader('Content-Type', 'application/json')
  res.statusCode = status
  res.end(JSON.stringify(data))
}

// Middleware handler for Vite
export async function viteBackendMiddleware(req, res, next) {
  // Only intercept saafy backend API routes
  if (!req.url.startsWith('/api/users') && 
      !req.url.startsWith('/api/playlists') && 
      !req.url.startsWith('/api/sessions') && 
      !req.url.startsWith('/api/analytics') &&
      !req.url.startsWith('/api/agent') &&
      !req.url.startsWith('/api/saavn')) {
    return next()
  }

  // CORS: reflect only allow-listed origins (never '*', cookies are involved).
  const origin = req.headers.origin
  res.setHeader('Vary', 'Origin')
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Access-Control-Allow-Credentials', 'true')
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  }
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    return res.end()
  }

  // Never sign or accept tokens without a real secret.
  if (configError) {
    return sendJson(res, { success: false, error: configError }, 503)
  }

  // Ensure DB is connected. The song catalogue proxy only uses the database as a cache, so it keeps
  // working (uncached) when the database is down; everything else needs it.
  let dbUp = true
  try {
    await connectToDatabase()
  } catch (err) {
    console.error('Database connection failed:', err)
    dbUp = false
    const isCatalogueProxy = req.method === 'GET' && String(req.url).split('?')[0] === '/api/saavn/proxy'
    if (!isCatalogueProxy) return sendJson(res, {
      success: false,
      error: 'Database connection failed. Check MONGODB_URI and MongoDB network access.'
    }, 503)
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  const pathname = url.pathname
  const method = req.method

  // Authentication gate. Everything except the routes below requires a valid
  // Bearer access token, and the acting user is ALWAYS taken from the token:
  // any client-supplied userId (body or query) is overwritten, so one user can
  // never read or modify another user's data.
  const PUBLIC_ROUTES = new Set([
    'POST /api/users/register',
    'GET /api/users/verify-email',
    'POST /api/users/login',
    'POST /api/users/refresh',
    'POST /api/users/logout',
    'POST /api/users/google-auth',
    'POST /api/users/forgot-password',
    'POST /api/users/reset-password',
    'GET /api/playlists/shared',
    'GET /api/saavn/proxy'
  ])
  let authUserId = null
  if (!PUBLIC_ROUTES.has(`${method} ${pathname}`)) {
    const authHeader = req.headers.authorization || ''
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null
    const decoded = verifyToken(bearer, 'access')
    if (!decoded || !decoded.userId) {
      return sendJson(res, { success: false, error: 'Authentication required' }, 401)
    }
    authUserId = String(decoded.userId)
    url.searchParams.set('userId', authUserId)
  }
  const getJsonBody = async (r) => {
    const body = await readJsonBody(r)
    if (authUserId) body.userId = authUserId
    return body
  }

  try {
    // Music assistant: POST /api/agent/chat
    if (method === 'POST' && pathname === '/api/agent/chat') {
      const allowed = await rateLimiter(req, res, `agent:${authUserId}`, 10, 60)
      if (!allowed) {
        return sendJson(res, { success: false, error: 'You are asking very quickly. Wait a minute and try again.' }, 429)
      }
      const body = await getJsonBody(req)
      const history = cleanHistory(body.messages)
      if (!history.length) {
        return sendJson(res, { success: false, error: 'Ask a question first.' }, 400)
      }
      try {
        const account = await User.findById(authUserId, 'settings').lean()
        const saved = cleanPreferences(account?.settings?.assistant)
        const { notes, ...answer } = await runAgent(history, listener(authUserId, body.taste, { Favorite, PlayLog, Playlist }), body.songId, saved, body.playing,
          body.voice ? { names: [...saved.favourite, ...(Array.isArray(body.taste?.artists) ? body.taste.artists : [])].filter((n) => typeof n === 'string').map((n) => n.slice(0, 60)) } : null)
        if (!notes.added.length && !notes.removed.length) return sendJson(res, { success: true, ...answer })
        const preferences = { ...saved, notes: saved.notes.filter((n) => !notes.removed.includes(n)).concat(notes.added).slice(0, MAX_NOTES) }
        await User.updateOne({ _id: authUserId }, { $set: { 'settings.assistant': preferences } })
        return sendJson(res, { success: true, ...answer, remembered: notes.added, forgotten: notes.removed, preferences })
      } catch (err) {
        if (!(err instanceof AgentError)) throw err
        return sendJson(res, { success: false, error: err.message }, err.status)
      }
    }

    // What the assistant knows about you: GET and POST /api/agent/preferences
    if (pathname === '/api/agent/preferences' && (method === 'GET' || method === 'POST')) {
      if (method === 'GET') {
        const account = await User.findById(authUserId, 'settings').lean()
        return sendJson(res, { success: true, preferences: cleanPreferences(account?.settings?.assistant), saved: !!account?.settings?.assistant })
      }
      // Fields that are sent replace the saved ones; the rest stay as they were.
      const body = await getJsonBody(req)
      const account = await User.findById(authUserId, 'settings').lean()
      const merged = cleanPreferences({ ...cleanPreferences(account?.settings?.assistant), ...body.preferences })
      const preferences = typeof body.addNote === 'string' ? cleanPreferences({ ...merged, notes: [...merged.notes, body.addNote] }) : merged
      await User.updateOne({ _id: authUserId }, { $set: { 'settings.assistant': preferences } })
      return sendJson(res, { success: true, preferences })
    }

    // Saavn Proxy with Caching: GET /api/saavn/proxy
    if (method === 'GET' && pathname === '/api/saavn/proxy') {
      const targetPath = url.searchParams.get('path')
      if (!targetPath) {
        return sendJson(res, { success: false, error: 'Path parameter is required' }, 400)
      }

      const cacheKey = targetPath.trim()
      if (cacheKey.length > 300 || !SAAVN_PATH_ALLOWLIST.test(cacheKey)) {
        return sendJson(res, { success: false, error: 'Path not allowed' }, 400)
      }

      try {
        const cached = dbUp ? await SaavnCache.findOne({ key: cacheKey }) : null
        if (cached) {
          console.log(`[CACHE HIT] JioSaavn API: ${cacheKey}`)
          return sendJson(res, cached.data, 200)
        }
      } catch (cacheErr) {
        console.warn(`Cache lookup failed for ${cacheKey}:`, cacheErr.message)
      }

      console.log(`[CACHE MISS] JioSaavn API: ${cacheKey}`)

      try {
        const upstreamUrl = `https://saafy-api.atharva070720.workers.dev${cacheKey}`
        const upstreamResponse = await fetch(upstreamUrl, {
          headers: {
            'Accept': 'application/json'
          }
        })

        if (!upstreamResponse.ok) {
          return sendJson(res, { success: false, error: `Upstream error: ${upstreamResponse.statusText}` }, upstreamResponse.status)
        }

        const data = await upstreamResponse.json()

        if (data && data.success && dbUp) {
          try {
            await SaavnCache.findOneAndUpdate(
              { key: cacheKey },
              { data, createdAt: new Date() },
              { upsert: true, new: true }
            )
          } catch (cacheWriteErr) {
            console.warn(`Failed to write to cache for ${cacheKey}:`, cacheWriteErr.message)
          }
        }

        return sendJson(res, data, 200)
      } catch (fetchErr) {
        console.error(`Upstream fetch failed for ${cacheKey}:`, fetchErr)
        return sendJson(res, { success: false, error: fetchErr.message || 'Upstream fetch failed' }, 500)
      }
    }

    // 1. Register User: POST /api/users/register
    if (method === 'POST' && pathname === '/api/users/register') {
      const body = await getJsonBody(req)
      const validationError = validateSchema(body, {
        username: { required: true, type: 'string', min: 3 },
        email: { required: true, type: 'string', email: true },
        password: { required: true, type: 'string', min: 6 }
      })
      if (validationError) {
        return sendJson(res, { success: false, error: validationError }, 400)
      }
      const { username, email, password } = body

      // Rate limit register: IP + username keyed
      const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || ''
      const rateLimitKey = `register:${ip}:${username}`
      const allowed = await rateLimiter(req, res, rateLimitKey, 5, 60) // 5 per minute
      if (!allowed) {
        return sendJson(res, { success: false, error: 'Too many registration requests. Please wait 60 seconds.' }, 429)
      }

      // Check if email or username already exists
      const existingUser = await User.findOne({ $or: [{ email }, { username }] })
      if (existingUser) {
        const errorField = existingUser.email === email ? 'Email' : 'Username'
        return sendJson(res, { success: false, error: `${errorField} is already registered` }, 400)
      }

      // Generate verification token
      const token = crypto.randomBytes(32).toString('hex')

      // Create new user (verified by default)
      const user = new User({
        username,
        email,
        password,
        isVerified: true,
        verificationToken: token
      })
      await user.save()

      // Log verification link
      const verificationLink = `http://${req.headers.host || 'localhost'}/api/users/verify-email?token=${token}`
      console.log(`\n==================================================`)
      console.log(`[EMAIL VERIFICATION] Click link to verify registration for ${email}:`)
      console.log(verificationLink)
      console.log(`==================================================\n`)

      return sendJson(res, {
        success: true,
        message: 'Registration successful! Verification email sent (link logged to server console).',
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          displayName: user.displayName || '',
          bio: user.bio || '',
          avatarColor: user.avatarColor,
          settings: user.settings || {},
          customEqPresets: user.customEqPresets || [],
          createdAt: user.createdAt
        }
      }, 201)
    }

    // Email verification route: GET /api/users/verify-email
    if (method === 'GET' && pathname === '/api/users/verify-email') {
      const token = url.searchParams.get('token')
      if (!token) {
        return sendJson(res, { success: false, error: 'Token is required' }, 400)
      }

      const user = await User.findOne({ verificationToken: token })
      if (!user) {
        return sendJson(res, { success: false, error: 'Invalid or expired verification token' }, 400)
      }

      user.isVerified = true
      user.verificationToken = undefined
      await user.save()

      res.setHeader('Content-Type', 'text/html')
      res.statusCode = 200
      return res.end(`
        <html>
          <head>
            <title>Email Verified - Saafy</title>
            <style>
              body { font-family: sans-serif; background: #121212; color: #ffffff; text-align: center; padding-top: 100px; }
              .card { background: #1e1e1e; max-width: 500px; margin: 0 auto; padding: 40px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.5); }
              h1 { color: #FF512F; }
              a { color: #DD2476; text-decoration: none; font-weight: bold; }
            </style>
          </head>
          <body>
            <div class="card">
              <h1>Email Verified Successfully!</h1>
              <p>Your email has been verified. You can now close this tab and log in to the Saafy app.</p>
            </div>
          </body>
        </html>
      `)
    }

    // 2. Login User: POST /api/users/login
    if (method === 'POST' && pathname === '/api/users/login') {
      const body = await getJsonBody(req)
      const validationError = validateSchema(body, {
        emailOrUsername: { required: true, type: 'string' },
        password: { required: true, type: 'string' }
      })
      if (validationError) {
        return sendJson(res, { success: false, error: validationError }, 400)
      }
      const { emailOrUsername, password } = body

      // Rate limit login: IP + username keyed
      const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || ''
      const rateLimitKey = `login:${ip}:${emailOrUsername}`
      const allowed = await rateLimiter(req, res, rateLimitKey, 5, 60) // 5 per minute
      if (!allowed) {
        return sendJson(res, { success: false, error: 'Too many login attempts. Please wait 60 seconds.' }, 429)
      }

      // Find user by email or username
      const user = await User.findOne({
        $or: [
          { email: emailOrUsername.toLowerCase() },
          { username: emailOrUsername }
        ]
      })

      if (!user) {
        return sendJson(res, { success: false, error: 'Invalid credentials' }, 400)
      }

      // Check password
      const isMatch = await user.comparePassword(password)
      if (!isMatch) {
        return sendJson(res, { success: false, error: 'Invalid credentials' }, 400)
      }

      // Check verification - auto-verify if needed
      if (user.isVerified === false) {
        user.isVerified = true
        await user.save()
      }

      // Migration: If password hash is not bcrypt, upgrade it to bcrypt
      const isBcrypt = user.password.startsWith('$2a$') || user.password.startsWith('$2b$') || user.password.startsWith('$2y$')
      if (!isBcrypt) {
        console.log(`[AUTH] Upgrading password hash to bcrypt for user: ${user.username}`)
        user.password = await bcrypt.hash(password, 10)
        await user.save()
      }

      // Generate tokens
      const accessToken = signToken({ userId: user._id, username: user.username }, 15 * 60)
      const refreshToken = signToken({ userId: user._id }, 7 * 24 * 60 * 60, 'refresh')

      // Save Refresh Token to MongoDB
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      const rt = new RefreshToken({ token: refreshToken, userId: user._id, expiresAt })
      await rt.save()

      // Set Cookie
      res.setHeader('Set-Cookie', `refreshToken=${refreshToken}; HttpOnly; Path=/; Max-Age=${7 * 24 * 60 * 60}; ${cookieFlags(req)}`)

      return sendJson(res, {
        success: true,
        message: 'Logged in successfully',
        accessToken,
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          displayName: user.displayName || '',
          bio: user.bio || '',
          avatarColor: user.avatarColor,
          settings: user.settings || {},
          customEqPresets: user.customEqPresets || [],
          createdAt: user.createdAt
        }
      }, 200)
    }

    // Refresh token rotation: POST /api/users/refresh
    if (method === 'POST' && pathname === '/api/users/refresh') {
      const cookies = parseCookies(req)
      const token = cookies.refreshToken
      if (!token) {
        return sendJson(res, { success: false, error: 'Refresh token is required' }, 401)
      }

      const decoded = verifyToken(token, 'refresh')
      if (!decoded) {
        return sendJson(res, { success: false, error: 'Invalid or expired refresh token' }, 401)
      }

      // Look up refresh token in DB
      const storedToken = await RefreshToken.findOne({ token })
      if (!storedToken) {
        // Reuse detection: if a refresh token is reused, delete all sessions for that user
        await RefreshToken.deleteMany({ userId: decoded.userId })
        return sendJson(res, { success: false, error: 'Token reuse detected. All sessions revoked.' }, 401)
      }

      // Rotate token: delete old, create new
      await RefreshToken.deleteOne({ _id: storedToken._id })

      const user = await User.findById(decoded.userId)
      if (!user) {
        return sendJson(res, { success: false, error: 'User not found' }, 401)
      }

      const newAccessToken = signToken({ userId: user._id, username: user.username }, 15 * 60)
      const newRefreshToken = signToken({ userId: user._id }, 7 * 24 * 60 * 60, 'refresh')

      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      const rt = new RefreshToken({ token: newRefreshToken, userId: user._id, expiresAt })
      await rt.save()

      res.setHeader('Set-Cookie', `refreshToken=${newRefreshToken}; HttpOnly; Path=/; Max-Age=${7 * 24 * 60 * 60}; ${cookieFlags(req)}`)
      return sendJson(res, { success: true, accessToken: newAccessToken }, 200)
    }

    // Logout route: POST /api/users/logout
    if (method === 'POST' && pathname === '/api/users/logout') {
      const cookies = parseCookies(req)
      const token = cookies.refreshToken
      if (token) {
        await RefreshToken.findOneAndDelete({ token })
      }
      res.setHeader('Set-Cookie', `refreshToken=; HttpOnly; Path=/; Max-Age=0; ${cookieFlags(req)}`)
      return sendJson(res, { success: true, message: 'Logged out successfully' }, 200)
    }

    // Google OAuth Login: POST /api/users/google-auth
    if (method === 'POST' && pathname === '/api/users/google-auth') {
      const { credential } = await getJsonBody(req)
      if (!credential) {
        return sendJson(res, { success: false, error: 'Google credential is required' }, 400)
      }

      const googleClientId = process.env.GOOGLE_CLIENT_ID
      if (!googleClientId) {
        return sendJson(res, { success: false, error: 'Google sign-in is not configured' }, 503)
      }

      try {
        const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(String(credential))}`)
        if (!verifyRes.ok) {
          return sendJson(res, { success: false, error: 'Failed to verify Google token' }, 400)
        }

        const googleUser = await verifyRes.json()
        // Token must be issued for THIS app and carry a verified email.
        if (googleUser.aud !== googleClientId || String(googleUser.email_verified) !== 'true') {
          return sendJson(res, { success: false, error: 'Invalid Google token' }, 401)
        }
        const { email, name, sub: googleId } = googleUser

        if (!email) {
          return sendJson(res, { success: false, error: 'Email not provided by Google' }, 400)
        }

        let user = await User.findOne({ email: email.toLowerCase() })
        if (!user) {
          let username = email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '')
          let uniqueUsername = username
          let counter = 1
          while (await User.findOne({ username: uniqueUsername })) {
            uniqueUsername = `${username}${counter++}`
          }

          user = new User({
            username: uniqueUsername,
            email: email.toLowerCase(),
            password: crypto.randomBytes(16).toString('hex'),
            displayName: name,
            avatarColor: 'linear-gradient(135deg, #4285F4 0%, #34A853 100%)',
            isVerified: true
          })
          await user.save()
        }

        const accessToken = signToken({ userId: user._id, username: user.username }, 15 * 60)
        const refreshToken = signToken({ userId: user._id }, 7 * 24 * 60 * 60, 'refresh')

        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        const rt = new RefreshToken({ token: refreshToken, userId: user._id, expiresAt })
        await rt.save()

        res.setHeader('Set-Cookie', `refreshToken=${refreshToken}; HttpOnly; Path=/; Max-Age=${7 * 24 * 60 * 60}; ${cookieFlags(req)}`)

        return sendJson(res, {
          success: true,
          message: 'Logged in with Google successfully',
          accessToken,
          user: {
            id: user._id,
            username: user.username,
            email: user.email,
            displayName: user.displayName || '',
            bio: user.bio || '',
            avatarColor: user.avatarColor,
            settings: user.settings || {},
            customEqPresets: user.customEqPresets || [],
            createdAt: user.createdAt
          }
        }, 200)

      } catch (err) {
        console.error('Google verification error:', err)
        return sendJson(res, { success: false, error: 'Google OAuth verification failed' }, 500)
      }
    }

    // Forgot password: POST /api/users/forgot-password
    if (method === 'POST' && pathname === '/api/users/forgot-password') {
      const { email } = await getJsonBody(req)
      if (!email) {
        return sendJson(res, { success: false, error: 'Email is required' }, 400)
      }

      const user = await User.findOne({ email: email.toLowerCase() })
      if (!user) {
        console.log(`[AUTH] Forgot password request for non-existent email: ${email}`)
        return sendJson(res, { success: true, message: 'If that email is registered, a password reset link has been logged to the console.' }, 200)
      }

      const token = crypto.randomBytes(32).toString('hex')
      user.resetPasswordToken = token
      user.resetPasswordExpires = new Date(Date.now() + 3600000) // 1 hour expiry
      await user.save()

      const resetLink = `http://${req.headers.host || 'localhost'}/api/users/reset-password?token=${token}`
      console.log(`\n==================================================`)
      console.log(`[PASSWORD RESET] Click link to reset password for ${email}:`)
      console.log(resetLink)
      console.log(`==================================================\n`)

      return sendJson(res, { success: true, message: 'If that email is registered, a password reset link has been logged to the console.' }, 200)
    }

    // Reset password: POST /api/users/reset-password
    if (method === 'POST' && pathname === '/api/users/reset-password') {
      const { token, newPassword } = await getJsonBody(req)
      if (!token || !newPassword) {
        return sendJson(res, { success: false, error: 'Token and new password are required' }, 400)
      }

      const user = await User.findOne({
        resetPasswordToken: token,
        resetPasswordExpires: { $gt: new Date() }
      })

      if (!user) {
        return sendJson(res, { success: false, error: 'Password reset token is invalid or has expired' }, 400)
      }

      user.password = newPassword // pre-save will hash with bcrypt
      user.resetPasswordToken = undefined
      user.resetPasswordExpires = undefined
      await user.save()

      return sendJson(res, { success: true, message: 'Password has been reset successfully' }, 200)
    }

    // NOTE: the former debug route `GET /api/users` (listed every user) was removed.

    // Update User Profile: POST /api/users/update-profile
    if (method === 'POST' && pathname === '/api/users/update-profile') {
      const { userId, displayName, bio, avatarColor } = await getJsonBody(req)
      if (!userId) {
        return sendJson(res, { success: false, error: 'User ID is required' }, 400)
      }

      const user = await User.findById(userId)
      if (!user) {
        return sendJson(res, { success: false, error: 'User not found' }, 404)
      }

      if (displayName !== undefined) user.displayName = displayName
      if (bio !== undefined) user.bio = bio
      if (avatarColor !== undefined) user.avatarColor = avatarColor

      await user.save()

      const userResponse = {
        id: user._id,
        username: user.username,
        email: user.email,
        displayName: user.displayName || '',
        bio: user.bio || '',
        avatarColor: user.avatarColor,
        settings: user.settings || {},
        customEqPresets: user.customEqPresets || [],
        createdAt: user.createdAt
      }

      return sendJson(res, { success: true, message: 'Profile updated successfully', user: userResponse }, 200)
    }

    // Sync User Settings: POST /api/users/settings/sync
    if (method === 'POST' && pathname === '/api/users/settings/sync') {
      const { userId, settings, customEqPresets } = await getJsonBody(req)
      if (!userId) {
        return sendJson(res, { success: false, error: 'User ID is required' }, 400)
      }

      const user = await User.findById(userId)
      if (!user) {
        return sendJson(res, { success: false, error: 'User not found' }, 404)
      }

      // The app's settings sync must not wipe what the assistant saved.
      if (settings !== undefined) user.settings = { ...settings, ...(user.settings?.assistant && { assistant: user.settings.assistant }) }
      if (customEqPresets !== undefined) user.customEqPresets = customEqPresets

      await user.save()
      return sendJson(res, { success: true, message: 'Settings synced successfully' }, 200)
    }

    // Get User Settings: GET /api/users/settings
    if (method === 'GET' && pathname === '/api/users/settings') {
      const userId = url.searchParams.get('userId')
      if (!userId) {
        return sendJson(res, { success: false, error: 'User ID is required' }, 400)
      }

      const user = await User.findById(userId, 'settings customEqPresets')
      if (!user) {
        return sendJson(res, { success: false, error: 'User not found' }, 404)
      }

      return sendJson(res, { success: true, settings: user.settings || {}, customEqPresets: user.customEqPresets || [] }, 200)
    }

    // 4. Get User Playlists: GET /api/playlists?userId=...
    if (method === 'GET' && pathname === '/api/playlists') {
      const userId = url.searchParams.get('userId')
      if (!userId) {
        return sendJson(res, { success: false, error: 'User ID is required' }, 400)
      }
      const playlists = await Playlist.find({ $or: [{ userId }, { collaborators: userId }] })
        .populate('userId', 'username email')
        .populate('collaborators', 'username email')
        .populate('songs.addedBy', 'username email')
        .sort({ createdAt: -1 })
      return sendJson(res, { success: true, playlists }, 200)
    }

    // 5. Create Playlist: POST /api/playlists/create
    if (method === 'POST' && pathname === '/api/playlists/create') {
      const { userId, name, image, songs } = await getJsonBody(req)
      if (!userId || !name) {
        return sendJson(res, { success: false, error: 'User ID and playlist name are required' }, 400)
      }
      // Optional starting songs (the assistant's draft), saved in the same write.
      const starting = new Map()
      for (const song of Array.isArray(songs) ? songs.slice(0, 50) : []) {
        if (song?.id && (song.name || song.title)) starting.set(String(song.id), playlistSong(song, userId))
      }
      const playlist = new Playlist({ userId, name, image, songs: [...starting.values()], collaborators: [] })
      await playlist.save()
      return sendJson(res, { success: true, message: 'Playlist created successfully', playlist }, 201)
    }

    // 5b. Update Playlist: POST /api/playlists/update
    if (method === 'POST' && pathname === '/api/playlists/update') {
      const { userId, playlistId, name, image, description, isPublic } = await getJsonBody(req)
      if (!userId || !playlistId) {
        return sendJson(res, { success: false, error: 'User ID and Playlist ID are required' }, 400)
      }
      const playlist = await Playlist.findOne({ _id: playlistId, $or: [{ userId }, { collaborators: userId }] })
      if (!playlist) {
        return sendJson(res, { success: false, error: 'Playlist not found or access denied' }, 404)
      }
      if (name !== undefined) playlist.name = name
      if (image !== undefined) playlist.image = image
      if (description !== undefined) playlist.description = String(description).slice(0, 300)
      // Only the owner can publish or unpublish
      if (isPublic !== undefined && String(playlist.userId) === String(userId)) playlist.isPublic = !!isPublic
      await playlist.save()
      return sendJson(res, { success: true, message: 'Playlist updated successfully', playlist }, 200)
    }

    // 5c. Reorder songs: POST /api/playlists/reorder  { userId, playlistId, songIds: [...] }
    if (method === 'POST' && pathname === '/api/playlists/reorder') {
      const { userId, playlistId, songIds } = await getJsonBody(req)
      if (!userId || !playlistId || !Array.isArray(songIds)) {
        return sendJson(res, { success: false, error: 'Missing required parameters' }, 400)
      }
      const playlist = await Playlist.findOne({ _id: playlistId, $or: [{ userId }, { collaborators: userId }] })
      if (!playlist) {
        return sendJson(res, { success: false, error: 'Playlist not found or access denied' }, 404)
      }
      const byId = new Map(playlist.songs.map((s) => [s.id, s]))
      const next = songIds.map((id) => byId.get(String(id))).filter(Boolean)
      // Keep anything the client did not mention (e.g. added meanwhile) at the end
      const seen = new Set(next.map((s) => s.id))
      playlist.songs.forEach((s) => { if (!seen.has(s.id)) next.push(s) })
      playlist.songs = next
      await playlist.save()
      await playlist.populate('songs.addedBy', 'username email')
      return sendJson(res, { success: true, playlist }, 200)
    }

    // 5d. Shared playlist (read only, no sign-in): GET /api/playlists/shared?id=...
    if (method === 'GET' && pathname === '/api/playlists/shared') {
      const id = url.searchParams.get('id')
      if (!id || !mongoose.isValidObjectId(id)) {
        return sendJson(res, { success: false, error: 'Playlist not found' }, 404)
      }
      const playlist = await Playlist.findOne({ _id: id, isPublic: true }).populate('userId', 'username')
      if (!playlist) {
        return sendJson(res, { success: false, error: 'This playlist is private or no longer exists' }, 404)
      }
      return sendJson(res, { success: true, playlist: {
        _id: playlist._id, name: playlist.name, image: playlist.image, description: playlist.description,
        owner: playlist.userId?.username || '', songs: playlist.songs,
      } }, 200)
    }

    // 6. Delete Playlist: POST /api/playlists/delete
    if (method === 'POST' && pathname === '/api/playlists/delete') {
      const { userId, playlistId } = await getJsonBody(req)
      if (!userId || !playlistId) {
        return sendJson(res, { success: false, error: 'User ID and Playlist ID are required' }, 400)
      }
      // Only the owner can delete the playlist
      const deleted = await Playlist.findOneAndDelete({ _id: playlistId, userId })
      if (!deleted) {
        return sendJson(res, { success: false, error: 'Playlist not found or access denied' }, 404)
      }
      return sendJson(res, { success: true, message: 'Playlist deleted successfully' }, 200)
    }

    // 7. Add Song to Playlist: POST /api/playlists/add-song
    if (method === 'POST' && pathname === '/api/playlists/add-song') {
      const { userId, playlistId, song } = await getJsonBody(req)
      if (!userId || !playlistId || !song || !song.id) {
        return sendJson(res, { success: false, error: 'Missing required parameters' }, 400)
      }
      
      const playlist = await Playlist.findOne({ _id: playlistId, $or: [{ userId }, { collaborators: userId }] })
      if (!playlist) {
        return sendJson(res, { success: false, error: 'Playlist not found or access denied' }, 404)
      }

      // Check if song already exists in playlist
      const exists = playlist.songs.some(s => s.id === song.id)
      if (exists) {
        return sendJson(res, { success: false, error: 'Song is already in this playlist' }, 400)
      }

      const cleanSong = playlistSong(song, userId)

      playlist.songs.push(cleanSong)
      await playlist.save()
      await playlist.populate('songs.addedBy', 'username email')

      return sendJson(res, { success: true, message: 'Song added to playlist', playlist }, 200)
    }

    // 8. Remove Song from Playlist: POST /api/playlists/remove-song
    if (method === 'POST' && pathname === '/api/playlists/remove-song') {
      const { userId, playlistId, songId } = await getJsonBody(req)
      if (!userId || !playlistId || !songId) {
        return sendJson(res, { success: false, error: 'Missing required parameters' }, 400)
      }

      const playlist = await Playlist.findOne({ _id: playlistId, $or: [{ userId }, { collaborators: userId }] })
      if (!playlist) {
        return sendJson(res, { success: false, error: 'Playlist not found or access denied' }, 404)
      }

      playlist.songs = playlist.songs.filter(s => s.id !== songId)
      await playlist.save()
      await playlist.populate('songs.addedBy', 'username email')

      return sendJson(res, { success: true, message: 'Song removed from playlist', playlist }, 200)
    }

    // 8b. Add Collaborator: POST /api/playlists/add-collaborator
    if (method === 'POST' && pathname === '/api/playlists/add-collaborator') {
      const { userId, playlistId, collaboratorName } = await getJsonBody(req)
      if (!userId || !playlistId || !collaboratorName) {
        return sendJson(res, { success: false, error: 'Missing required parameters' }, 400)
      }

      // Only owner can add collaborator
      const playlist = await Playlist.findOne({ _id: playlistId, userId })
      if (!playlist) {
        return sendJson(res, { success: false, error: 'Playlist not found or access denied' }, 404)
      }

      // Find user to add by username or email
      const collaborator = await User.findOne({
        $or: [
          { username: collaboratorName.trim() },
          { email: collaboratorName.trim().toLowerCase() }
        ]
      })

      if (!collaborator) {
        return sendJson(res, { success: false, error: 'User not found' }, 404)
      }

      // Cannot add self
      if (collaborator._id.toString() === userId.toString()) {
        return sendJson(res, { success: false, error: 'You are already the owner of this playlist' }, 400)
      }

      // Check if already a collaborator
      if (playlist.collaborators.includes(collaborator._id)) {
        return sendJson(res, { success: false, error: 'User is already a collaborator' }, 400)
      }

      playlist.collaborators.push(collaborator._id)
      await playlist.save()
      await playlist.populate('collaborators', 'username email')

      return sendJson(res, { success: true, message: 'Collaborator added successfully', playlist }, 200)
    }

    // 8c. Remove Collaborator: POST /api/playlists/remove-collaborator
    if (method === 'POST' && pathname === '/api/playlists/remove-collaborator') {
      const { userId, playlistId, collaboratorId } = await getJsonBody(req)
      if (!userId || !playlistId || !collaboratorId) {
        return sendJson(res, { success: false, error: 'Missing required parameters' }, 400)
      }

      // Only owner can remove collaborator
      const playlist = await Playlist.findOne({ _id: playlistId, userId })
      if (!playlist) {
        return sendJson(res, { success: false, error: 'Playlist not found or access denied' }, 404)
      }

      playlist.collaborators = playlist.collaborators.filter(id => id.toString() !== collaboratorId.toString())
      await playlist.save()
      await playlist.populate('collaborators', 'username email')

      return sendJson(res, { success: true, message: 'Collaborator removed successfully', playlist }, 200)
    }

    // 8d. Get Collaborators: GET /api/playlists/collaborators?playlistId=...
    if (method === 'GET' && pathname === '/api/playlists/collaborators') {
      const playlistId = url.searchParams.get('playlistId')
      if (!playlistId) {
        return sendJson(res, { success: false, error: 'Playlist ID is required' }, 400)
      }
      const playlist = await Playlist.findById(playlistId).populate('collaborators', 'username email')
      if (!playlist) {
        return sendJson(res, { success: false, error: 'Playlist not found' }, 404)
      }
      return sendJson(res, { success: true, collaborators: playlist.collaborators }, 200)
    }

    // ==========================================================================
    // CROSS-DEVICE SESSIONS
    // ==========================================================================

    // 10. Sync Session: POST /api/sessions/sync
    if (method === 'POST' && pathname === '/api/sessions/sync') {
      const { userId, currentSong, progressSeconds, isPlaying, queue } = await getJsonBody(req)
      if (!userId) {
        return sendJson(res, { success: false, error: 'User ID is required' }, 400)
      }

      const session = await ActiveSession.findOneAndUpdate(
        { userId },
        { currentSong, progressSeconds, isPlaying, queue, lastActive: new Date() },
        { upsert: true, new: true }
      )

      return sendJson(res, { success: true, session }, 200)
    }

    // 11. Get Active Session: GET /api/sessions/status?userId=...
    if (method === 'GET' && pathname === '/api/sessions/status') {
      const userId = url.searchParams.get('userId')
      if (!userId) {
        return sendJson(res, { success: false, error: 'User ID is required' }, 400)
      }

      const session = await ActiveSession.findOne({ userId })
      if (!session) {
        return sendJson(res, { success: true, active: false }, 200)
      }

      // Check if session was updated in the last 15 minutes
      const isActive = (Date.now() - new Date(session.lastActive).getTime()) < 15 * 60 * 1000
      return sendJson(res, { success: true, active: isActive, session }, 200)
    }

    // ==========================================================================
    // LIKED SONGS / FAVORITES
    // ==========================================================================

    // Get all favorites: GET /api/users/favorites?userId=...
    if (method === 'GET' && pathname === '/api/users/favorites') {
      const userId = url.searchParams.get('userId')
      if (!userId) {
        return sendJson(res, { success: false, error: 'User ID is required' }, 400)
      }
      const favorites = await Favorite.find({ userId }).sort({ createdAt: -1 })
      return sendJson(res, { success: true, favorites }, 200)
    }

    // Add to favorites: POST /api/users/favorites/add
    if (method === 'POST' && pathname === '/api/users/favorites/add') {
      const { userId, song } = await getJsonBody(req)
      if (!userId || !song || !song.id) {
        return sendJson(res, { success: false, error: 'Missing required parameters' }, 400)
      }

      // Check if already liked
      const exists = await Favorite.findOne({ userId, 'song.id': String(song.id) })
      if (exists) {
        return sendJson(res, { success: false, error: 'Song is already in Liked Songs' }, 400)
      }

      const imageUrl = (typeof song.image === 'string' && song.image) || song.image?.[2]?.link || song.image?.[2]?.url ||
                       song.image?.[1]?.link || song.image?.[1]?.url ||
                       song.image?.[0]?.link || song.image?.[0]?.url ||
                       song.image || song.imageUrl || ''

      const cleanSong = {
        id: String(song.id),
        name: song.name || song.title,
        primaryArtists: song.primaryArtists || '',
        image: imageUrl,
        duration: Number(song.duration) || 0,
        album: song.album?.name || song.album || ''
      }

      const favorite = new Favorite({ userId, song: cleanSong })
      await favorite.save()

      return sendJson(res, { success: true, message: 'Song added to Liked Songs', favorite }, 201)
    }

    // Remove from favorites: POST /api/users/favorites/remove
    if (method === 'POST' && pathname === '/api/users/favorites/remove') {
      const { userId, songId } = await getJsonBody(req)
      if (!userId || !songId) {
        return sendJson(res, { success: false, error: 'Missing required parameters' }, 400)
      }

      const deleted = await Favorite.findOneAndDelete({ userId, 'song.id': String(songId) })
      if (!deleted) {
        return sendJson(res, { success: false, error: 'Song not found in Liked Songs' }, 404)
      }

      return sendJson(res, { success: true, message: 'Song removed from Liked Songs' }, 200)
    }

    // ==========================================================================
    // ANALYTICS & Wrapped
    // ==========================================================================

    // 12. Track Play: POST /api/analytics/track
    if (method === 'POST' && pathname === '/api/analytics/track') {
      const { userId, songId, songName, artistName, duration, song } = await getJsonBody(req)
      if (!userId || !songId || !songName || !artistName) {
        return sendJson(res, { success: false, error: 'Missing analytics details' }, 400)
      }

      const playLog = new PlayLog({ userId, songId, songName, artistName, duration, song })
      await playLog.save()

      return sendJson(res, { success: true, message: 'Play logged successfully' }, 201)
    }

    // Get Listening History: GET /api/analytics/history?userId=...
    if (method === 'GET' && pathname === '/api/analytics/history') {
      const userId = url.searchParams.get('userId')
      if (!userId) {
        return sendJson(res, { success: false, error: 'User ID is required' }, 400)
      }

      const playLogs = await PlayLog.find({ userId }).sort({ playedAt: -1 }).limit(50)
      const history = playLogs
        .map(log => log.song || {
          id: log.songId,
          name: log.songName,
          title: log.songName,
          primaryArtists: log.artistName,
          duration: log.duration
        })
      return sendJson(res, { success: true, history }, 200)
    }

    // 13. Get Analytics Summary: GET /api/analytics/summary?userId=...
    if (method === 'GET' && pathname === '/api/analytics/summary') {
      const userId = url.searchParams.get('userId')
      const timeRange = url.searchParams.get('timeRange') || 'all'
      if (!userId) {
        return sendJson(res, { success: false, error: 'User ID is required' }, 400)
      }

      const userObjectId = new mongoose.Types.ObjectId(userId)
      const matchStage = { userId: userObjectId }

      // Date filtering based on timeRange
      if (timeRange === '7d') {
        matchStage.playedAt = { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
      } else if (timeRange === '30d') {
        matchStage.playedAt = { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
      }

      // Total Listening Time in Minutes & total play count
      const durationStats = await PlayLog.aggregate([
        { $match: matchStage },
        { $group: { _id: null, totalSeconds: { $sum: "$duration" }, totalPlays: { $sum: 1 } } }
      ])

      const totalPlays = durationStats[0]?.totalPlays || 0
      const totalMinutes = Math.round((durationStats[0]?.totalSeconds || 0) / 60)

      // Top 5 Artists
      const topArtists = await PlayLog.aggregate([
        { $match: matchStage },
        { $group: { _id: "$artistName", playCount: { $sum: 1 } } },
        { $sort: { playCount: -1 } },
        { $limit: 5 }
      ])

      // Top 5 Songs
      const topSongs = await PlayLog.aggregate([
        { $match: matchStage },
        { $group: { _id: "$songId", songName: { $first: "$songName" }, artistName: { $first: "$artistName" }, playCount: { $sum: 1 } } },
        { $sort: { playCount: -1 } },
        { $limit: 5 }
      ])

      // Time of Day aggregation (IST +05:30)
      const timeOfDayStats = await PlayLog.aggregate([
        { $match: matchStage },
        {
          $project: {
            hour: { $hour: { date: "$playedAt", timezone: "+05:30" } }
          }
        },
        {
          $group: {
            _id: {
              $cond: [
                { $and: [{ $gte: ["$hour", 6] }, { $lt: ["$hour", 12] }] }, "morning",
                {
                  $cond: [
                    { $and: [{ $gte: ["$hour", 12] }, { $lt: ["$hour", 17] }] }, "afternoon",
                    {
                      $cond: [
                        { $and: [{ $gte: ["$hour", 17] }, { $lt: ["$hour", 21] }] }, "evening",
                        "night"
                      ]
                    }
                  ]
                }
              ]
            },
            count: { $sum: 1 }
          }
        }
      ])

      const timeOfDay = { morning: 0, afternoon: 0, evening: 0, night: 0 }
      timeOfDayStats.forEach(item => {
        if (item._id && timeOfDay.hasOwnProperty(item._id)) {
          timeOfDay[item._id] = item.count
        }
      })

      // Daily trend aggregation
      const trendStats = await PlayLog.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$playedAt", timezone: "+05:30" } },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ])

      let trend = []
      if (timeRange === '7d' || timeRange === '30d') {
        const days = timeRange === '7d' ? 7 : 30
        const trendMap = new Map(trendStats.map(t => [t._id, t.count]))
        for (let i = days - 1; i >= 0; i--) {
          const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000)
          const localDate = new Date(date.getTime() + 5.5 * 60 * 60 * 1000)
          const dateString = localDate.toISOString().split('T')[0]
          trend.push({
            date: dateString,
            count: trendMap.get(dateString) || 0
          })
        }
      } else {
        trend = trendStats.map(t => ({ date: t._id, count: t.count }))
      }

      return sendJson(res, {
        success: true,
        stats: {
          totalPlays,
          totalMinutes,
          topArtists: topArtists.map(a => ({ artistName: a._id, playCount: a.playCount })),
          topSongs: topSongs.map(s => ({ songId: s._id, songName: s.songName, artistName: s.artistName, playCount: s.playCount })),
          timeOfDay,
          trend
        }
      }, 200)
    }

    // 9. Import Spotify Playlist: POST /api/playlists/import-spotify
    if (method === 'POST' && pathname === '/api/playlists/import-spotify') {
      const { userId, playlistUrl } = await getJsonBody(req)
      if (!userId || !playlistUrl) {
        return sendJson(res, { success: false, error: 'User ID and Spotify Playlist URL/ID are required' }, 400)
      }

      // Reload .env manually to ensure fresh variables are present
      try {
        const envPath = path.resolve(process.cwd(), '.env')
        if (fs.existsSync(envPath)) {
          const envConfig = fs.readFileSync(envPath, 'utf8')
          envConfig.split('\n').forEach(line => {
            const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/)
            if (match) {
              const key = match[1]
              let val = match[2] || ''
              val = val.trim().replace(/(^['"]|['"]$)/g, '')
              process.env[key] = val
            }
          })
        }
      } catch (e) {
        console.warn("Failed to reload .env dynamically inside handler:", e)
      }

      // Extract playlist ID
      let playlistId = playlistUrl.trim()
      if (playlistId.includes('spotify.com') || playlistId.includes('open.spotify')) {
        const urlMatch = playlistId.match(/playlist\/([a-zA-Z0-9]+)/)
        if (urlMatch) {
          playlistId = urlMatch[1]
        } else {
          return sendJson(res, { success: false, error: 'Invalid Spotify playlist URL format' }, 400)
        }
      } else if (playlistId.startsWith('spotify:playlist:')) {
        playlistId = playlistId.replace('spotify:playlist:', '')
      }

      // Check if credentials are present
      const clientId = process.env.SPOTIFY_CLIENT_ID
      const clientSecret = process.env.SPOTIFY_CLIENT_SECRET

      if (!clientId || !clientSecret || clientId === 'your_spotify_client_id_here' || clientSecret === 'your_spotify_client_secret_here') {
        return sendJson(res, { 
          success: false, 
          error: 'Spotify API credentials are not configured on the server. Please add your SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET to the .env file.' 
        }, 500)
      }

      try {
        let playlistName = 'Imported Spotify Playlist'
        let playlistCoverUrl = null
        let songs = []
        let importedVia = 'api'

        const refreshToken = process.env.SPOTIFY_REFRESH_TOKEN
        const hasRefreshToken = refreshToken && refreshToken !== 'your_spotify_refresh_token_here'

        if (hasRefreshToken) {
          try {
            console.log('Using SPOTIFY_REFRESH_TOKEN to authenticate with Spotify API...')
            const authString = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
            const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
              method: 'POST',
              headers: {
                'Authorization': `Basic ${authString}`,
                'Content-Type': 'application/x-www-form-urlencoded'
              },
              body: new URLSearchParams({
                grant_type: 'refresh_token',
                refresh_token: refreshToken
              })
            })

            if (!tokenResponse.ok) {
              const errData = await tokenResponse.json().catch(() => ({}))
              throw new Error(`Failed to refresh access token: ${errData.error_description || tokenResponse.statusText}`)
            }

            const { access_token } = await tokenResponse.json()

            // Fetch playlist details from Spotify API
            console.log(`Fetching playlist metadata for ${playlistId} from API...`)
            const playlistResponse = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}`, {
              headers: {
                'Authorization': `Bearer ${access_token}`
              }
            })

            if (!playlistResponse.ok) {
              throw new Error(`Failed to fetch playlist details: ${playlistResponse.statusText}`)
            }

            const spotifyPlaylist = await playlistResponse.json()
            playlistName = spotifyPlaylist.name || 'Imported Spotify Playlist'
            if (spotifyPlaylist.images && spotifyPlaylist.images.length > 0) {
              playlistCoverUrl = spotifyPlaylist.images[0].url
            }

            // Fetch playlist items (tracks) with pagination support
            console.log(`Fetching playlist items for ${playlistId} from API...`)
            let nextUrl = `https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=100`
            let pageCount = 0

            while (nextUrl && pageCount < 5) {
              pageCount++
              const itemsResponse = await fetch(nextUrl, {
                headers: {
                  'Authorization': `Bearer ${access_token}`
                }
              })

              if (!itemsResponse.ok) {
                throw new Error(`Failed to fetch playlist items on page ${pageCount}: ${itemsResponse.statusText} (${itemsResponse.status})`)
              }

              const itemsData = await itemsResponse.json()
              const items = itemsData.items || []

              const mappedTracks = items
                .filter(item => item && item.track)
                .map(item => {
                  const track = item.track
                  const artistNames = track.artists ? track.artists.map(a => a.name).join(', ') : 'Unknown Artist'
                  const albumName = track.album ? track.album.name : ''
                  const imageUrl = track.album?.images?.[1]?.url || track.album?.images?.[0]?.url || ''

                  return {
                    id: `spotify:${track.id}`,
                    name: track.name || 'Unknown Track',
                    primaryArtists: artistNames,
                    image: imageUrl,
                    duration: Math.round((track.duration_ms || 0) / 1000),
                    album: albumName
                  }
                })

              songs.push(...mappedTracks)
              nextUrl = itemsData.next
            }

            console.log(`Successfully fetched ${songs.length} tracks via Spotify Web API.`)

          } catch (apiErr) {
            console.warn('Spotify API call failed, falling back to scraper path:', apiErr.message)
            importedVia = 'scraper'
          }
        } else {
          console.log('No SPOTIFY_REFRESH_TOKEN found in .env, using scraper path...')
          importedVia = 'scraper'
        }

        // Scraper Path
        if (importedVia === 'scraper') {
          console.log(`Scraping public Spotify embed page for playlist ${playlistId}...`)
          const embedUrl = `https://open.spotify.com/embed/playlist/${playlistId}`
          const embedRes = await fetch(embedUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
          })

          if (!embedRes.ok) {
            throw new Error(`Failed to fetch public Spotify playlist embed page: ${embedRes.status} ${embedRes.statusText}`)
          }

          const html = await embedRes.text()
          const jsonMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/)
          if (!jsonMatch) {
            throw new Error('Could not parse playlist tracks from public embed page.')
          }

          const data = JSON.parse(jsonMatch[1])
          const entity = data.props?.pageProps?.state?.data?.entity || data.props?.pageProps?.playlist
          if (!entity) {
            throw new Error('Spotify playlist data not found in embed page.')
          }

          playlistName = entity.name || entity.title || 'Imported Spotify Playlist'
          playlistCoverUrl = entity.coverArt?.sources?.[0]?.url || entity.images?.[0]?.url || ''

          const trackList = entity.trackList || entity.tracks?.items || []
          songs = trackList.map(item => {
            const trackId = item.uri ? item.uri.split(':').pop() : ''
            const trackName = item.title || item.name || 'Unknown Track'
            
            let artistNames = 'Unknown Artist'
            if (item.subtitle) {
              artistNames = item.subtitle.replace(/\u00a0/g, ' ')
            } else if (item.artists) {
              artistNames = item.artists.map(a => a.name).join(', ')
            } else if (item.track?.artists) {
              artistNames = item.track.artists.map(a => a.name).join(', ')
            }

            const duration = item.duration ? Math.round(item.duration / 1000) : 
                            (item.track?.duration_ms ? Math.round(item.track.duration_ms / 1000) : 0)

            const albumName = item.album?.name || playlistName

            return {
              id: `spotify:${trackId}`,
              name: trackName,
              primaryArtists: artistNames,
              image: playlistCoverUrl, // Scraper doesn't have per-track images, fall back to playlist cover
              duration,
              album: albumName
            }
          })

          console.log(`Successfully scraped ${songs.length} tracks from public Spotify embed page.`)
        }

        // Convert cover image to base64 if url is present
        let playlistBase64Image = null
        if (playlistCoverUrl) {
          try {
            const coverHost = new URL(playlistCoverUrl)
            if (coverHost.protocol !== 'https:' || !SPOTIFY_IMAGE_HOSTS.test(coverHost.hostname)) {
              throw new Error(`Refusing to fetch cover from untrusted host ${coverHost.hostname}`)
            }
            const imgRes = await fetch(coverHost.href)
            if (imgRes.ok) {
              const buffer = await imgRes.arrayBuffer()
              const base64 = Buffer.from(buffer).toString('base64')
              playlistBase64Image = `data:image/jpeg;base64,${base64}`
            }
          } catch (imgErr) {
            console.warn('Failed to convert playlist cover image to base64:', imgErr)
          }
        }

        // Save imported playlist to Saafy DB
        const playlist = new Playlist({
          userId,
          name: playlistName,
          image: playlistBase64Image,
          songs
        })

        await playlist.save()

        return sendJson(res, {
          success: true,
          message: `Spotify playlist imported successfully via ${importedVia}!`,
          playlist
        }, 201)

      } catch (spotifyErr) {
        console.error('Spotify import error:', spotifyErr)
        return sendJson(res, { success: false, error: `Spotify API Error: ${spotifyErr.message}` }, 500)
      }
    }

    // Route not matched
    return sendJson(res, { success: false, error: 'Not found' }, 404)

  } catch (error) {
    console.error('API Error:', error)
    return sendJson(res, { success: false, error: error.message || 'Internal server error' }, 500)
  }
}
