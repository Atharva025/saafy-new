import mongoose from 'mongoose'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import bcrypt from 'bcryptjs'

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
  createdAt: { type: Date, default: Date.now }
})

// Hash password before saving
userSchema.pre('save', async function() {
  if (!this.isModified('password')) return
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.pbkdf2Sync(this.password, salt, 1000, 64, 'sha512').toString('hex')
  this.password = `${salt}:${hash}`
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

// Body parser helper
async function getJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', chunk => {
      body += chunk
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'))
      } catch (err) {
        reject(err)
      }
    })
  })
}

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
      !req.url.startsWith('/api/analytics')) {
    return next()
  }

  // Ensure DB is connected
  await connectToDatabase()

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  const pathname = url.pathname
  const method = req.method

  try {
    // 1. Register User: POST /api/users/register
    if (method === 'POST' && pathname === '/api/users/register') {
      const { username, email, password } = await getJsonBody(req)

      if (!username || !email || !password) {
        return sendJson(res, { success: false, error: 'All fields are required' }, 400)
      }

      // Check if email or username already exists
      const existingUser = await User.findOne({ $or: [{ email }, { username }] })
      if (existingUser) {
        const errorField = existingUser.email === email ? 'Email' : 'Username'
        return sendJson(res, { success: false, error: `${errorField} is already registered` }, 400)
      }

      // Create new user
      const user = new User({ username, email, password })
      await user.save()

      return sendJson(res, {
        success: true,
        message: 'User registered successfully',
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

    // 2. Login User: POST /api/users/login
    if (method === 'POST' && pathname === '/api/users/login') {
      const { emailOrUsername, password } = await getJsonBody(req)

      if (!emailOrUsername || !password) {
        return sendJson(res, { success: false, error: 'All fields are required' }, 400)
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

      return sendJson(res, {
        success: true,
        message: 'Logged in successfully',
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

    // 3. Get All Users (for testing/debug connectivity): GET /api/users
    if (method === 'GET' && pathname === '/api/users') {
      const users = await User.find({}, '-password').sort({ createdAt: -1 })
      return sendJson(res, { success: true, users }, 200)
    }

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

      if (settings !== undefined) user.settings = settings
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
      const { userId, name, image } = await getJsonBody(req)
      if (!userId || !name) {
        return sendJson(res, { success: false, error: 'User ID and playlist name are required' }, 400)
      }
      const playlist = new Playlist({ userId, name, image, songs: [], collaborators: [] })
      await playlist.save()
      return sendJson(res, { success: true, message: 'Playlist created successfully', playlist }, 201)
    }

    // 5b. Update Playlist: POST /api/playlists/update
    if (method === 'POST' && pathname === '/api/playlists/update') {
      const { userId, playlistId, name, image } = await getJsonBody(req)
      if (!userId || !playlistId) {
        return sendJson(res, { success: false, error: 'User ID and Playlist ID are required' }, 400)
      }
      const playlist = await Playlist.findOne({ _id: playlistId, $or: [{ userId }, { collaborators: userId }] })
      if (!playlist) {
        return sendJson(res, { success: false, error: 'Playlist not found or access denied' }, 404)
      }
      if (name !== undefined) playlist.name = name
      if (image !== undefined) playlist.image = image
      await playlist.save()
      return sendJson(res, { success: true, message: 'Playlist updated successfully', playlist }, 200)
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

      // Extract details
      const imageUrl = song.image?.[2]?.link || song.image?.[2]?.url ||
                       song.image?.[1]?.link || song.image?.[1]?.url ||
                       song.image?.[0]?.link || song.image?.[0]?.url ||
                       song.imageUrl || ''

      const cleanSong = {
        id: String(song.id),
        name: song.name || song.title,
        primaryArtists: song.primaryArtists || '',
        image: imageUrl,
        duration: Number(song.duration) || 0,
        album: song.album?.name || song.album || '',
        addedBy: userId,
        addedAt: new Date()
      }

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

      const imageUrl = song.image?.[2]?.link || song.image?.[2]?.url ||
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
            const imgRes = await fetch(playlistCoverUrl)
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
