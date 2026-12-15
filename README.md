# 🎵 Saafy - Premium Music Player (Web & Desktop)

Welcome to **Saafy**, a luxury-grade, professional music streaming and local library application. It functions as both a responsive web application and a native Windows desktop app via Electron.

This repository is built using **React 19**, **Vite 7**, **Tailwind CSS 4**, and **Electron 40**. It delivers frosted-glass visuals, skeuomorphic player states, studio-grade DSP audio manipulation, an AI-powered playlist compiler, public Spotify playlist imports, custom user profiles, sleep timers, custom equalizer presets, and a database-backed cloud synchronization system.

This document is optimized as a **Developer & AI Agent Reference Manual** to provide deep context on the codebase architecture, file layout, design system tokens, API schema, state hooks, and native hooks.

---

## 💎 Luxury Design System & UI Architecture

Every UI component in Saafy adheres to a unified **Luxury Design System** built on glassmorphism, spring physics, and high-precision micro-interactions:

* **Frosted Glassmorphism**: Utilizes `backdrop-filter: blur(28px...36px) saturate(180%...210%)` paired with semi-transparent HSL color fills (`rgba(20, 17, 15, 0.94)` in dark mode, `rgba(255, 253, 250, 0.97)` in light mode).
* **Top-Edge Inset Sheen**: Cards and floating panels feature subtle top-edge light reflections (`inset 0 1px 0 rgba(255,255,255,0.12)` in dark mode, `inset 0 1.5px 0 #ffffff` in light mode).
* **Spring-Physics Motion**: Interactive hover and active states utilize custom cubic-bezier spring curves (`cubic-bezier(0.34, 1.56, 0.64, 1)` and `cubic-bezier(0.16, 1, 0.3, 1)`).
* **Neon Amplitude Glow**: Visualizers, active song rows, and audio controls emit reactive glow halos (`box-shadow: 0 0 20px var(--color-accent)`) mapped to audio decibel levels and dominant album artwork colors.

---

## 🗺️ System Map & File References

Below is the directory hierarchy mapping each file to its logical component:

```
saafy-new/
├── electron-main.js          # Electron main process (lifecycle, tray, global shortcuts, native APIs)
├── preload.js                # Secure IPC bridge (defines window.electronAPI context bridge)
├── package.json              # App configuration, build settings (electron-builder), scripts, & packages
├── index.html                # Main entry point document for the Web/Electron Renderer
├── src/
│   ├── main.jsx              # React mounting root
│   ├── App.jsx               # App routing (HashRouter), page layouts (HomePage, AppContent), and root contexts
│   ├── index.css             # Main styling system, CSS Variables, luxury theme parameters
│   ├── components/           # UI Modules and Interactive Overlays (27 Polished Primitives & Views)
│   │   ├── Tooltip.jsx       # Ultra-deep glass tooltip with top-edge inset sheen & entrance physics
│   │   ├── IconButton.jsx    # Button primitive with spring hover, active glow rings, and badge positioning
│   │   ├── AnimatedLikeButton.jsx # 8-dot particle burst animation with double expansion glow rings
│   │   ├── SkeletonLoader.jsx # Polished skeletal loader with shimmering gradient sweeps and textured wells
│   │   ├── ErrorBoundary.jsx # Glass error card with ripple pulse icon and gradient retry buttons
│   │   ├── BasicPlayer.jsx   # Modern floating capsule player with reactive album art color backplates
│   │   ├── ImmersivePlayer.jsx # Full-screen skeuomorphic cassette deck with spinning reels & synced lyrics
│   │   ├── MiniPlayer.jsx    # Compact floating player widget with glass container & track progress thumb
│   │   ├── LocalMusicPlayer.jsx # Scanned local library files, ID3 tagger trigger, and directory picker
│   │   ├── AIAssistantModal.jsx # Natural Language vibe playlist generator with prompt focus glow rings
│   │   ├── SpotifyImportModal.jsx # Spotify playlist URL parser & JioSaavn track matching engine with brand glow
│   │   ├── MetadataTaggerModal.jsx # ID3 tag editor and online JioSaavn metadata match lookups
│   │   ├── KeyboardShortcuts.jsx # Floating shortcuts card overlay with trigger shortcut button
│   │   ├── AudioVisualizer.jsx # Canvas audio visualizer (Wave Curve & Rounded Bars modes) with neon amplitude glow
│   │   ├── DSPPanel.jsx      # Studio DSP controls (5-Band sliders, custom presets manager, reverb, karaoke)
│   │   ├── QueuePanel.jsx    # Playback queue manager with Now Playing highlight card and drag-reorder
│   │   ├── SongList.jsx      # Multi-column track rows with active dynamic color glass & spring hover lift
│   │   ├── DiscoverSection.jsx # Featured music cards, curated carousels, and genre discovery feeds
│   │   ├── BasicSearch.jsx   # Live search bar with rotating placeholders & glass suggestions dropdown
│   │   ├── ArtistPage.jsx    # Artist discography view with track tables, hero header, and category filters
│   │   ├── ArtistsDirectoryPage.jsx # Directory of featured artists with seed queries & genre filters
│   │   ├── Stats.jsx         # Personal listening statistics, time-of-day charts, and top artists
│   │   ├── Settings.jsx      # Settings pane (profiles, sleep timers, cloud sync, audio presets, bitrate)
│   │   ├── CategoryRibbon.jsx # Horizontal genre-scrolling ribbon with neon active sliding indicator
│   │   ├── UserAuthModal.jsx # Authentication dialog with glass card panel and input focus rings
│   │   └── UserProfileDropdown.jsx # User stats, settings, custom avatar colors, display names, bios
│   ├── context/              # Global React Context providers
│   │   ├── PlayerContext.jsx # Player engine core, Web Audio context, audio pipeline, sleep timers, custom EQ, sync states
│   │   ├── ThemeContext.jsx  # Dark/Light CSS styling variable controllers
│   │   └── ToastContext.jsx  # Dynamic slide-in status toasts
│   ├── lib/                  # Backend services and hardware modules
│   │   ├── api.js            # Secure wrapper for JioSaavn, Recommender, profile updating, cloud settings sync, and auth
│   │   ├── discovery.js      # Curated dashboard feeds, personalized mixtures, genre recommendations
│   │   ├── electron.js       # Safe Electron API helper methods
│   │   ├── encryption.js     # AES/XOR storage cryptography wrapper
│   │   ├── offlineCache.js   # IndexedDB (browser) & electron-store (desktop) cache managers
│   │   └── security.js       # XSS filtering, request validators, API rate-limiters
│   └── utils/
│       ├── colorExtractor.js # Extracts average cover art tones to feed player gradient canvases
│       ├── image.js          # Client-side image canvas compressors for playlist cover art
│       └── sessionStorage.js # Playback session history managers
```

---

## 🏗️ Architectural Blueprints

### 1. IPC Communications & Window Bridge (Desktop Mode)
The desktop version runs inside an Electron shell. Communication between the React UI (Renderer) and the system OS (Main) is mediated through a sandboxed Preload bridge.

```mermaid
sequenceDiagram
    participant Renderer as React Renderer (App.jsx)
    participant Preload as Preload Bridge (preload.js)
    participant Main as Electron Main (electron-main.js)
    participant OS as OS Native (Filesystem, Tray, Shortcuts)

    Renderer->>Preload: window.electronAPI.selectMusicFolder()
    Preload->>Main: IPC Invoke: 'select-music-folder'
    Main->>OS: Open folder selector window dialog
    OS-->>Main: Returns Directory Path
    Main-->>Preload: Returns Folder Path
    Preload-->>Renderer: Resolves Folder Path Promise

    OS->>Main: Global Media Key Pressed (Play/Pause)
    Main->>Preload: IPC Send: 'media-control', 'playpause'
    Preload->>Renderer: callback('playpause') -> Toggle Audio Playback
```

### 2. Audio Processing Pipeline (Web Audio API)
Every audio stream passes through a series of audio nodes managed inside `PlayerContext` to enable live DSP adjustments before reaching the physical audio output.

```mermaid
graph TD
    AudioElement[Audio Stream / Local File] --> MediaSource[MediaElementAudioSourceNode]
    MediaSource --> KaraokeNode[Vocal Reducer Node: Phase Inversion]
    KaraokeNode --> EQ1[60Hz Sub-Bass Filter]
    EQ1 --> EQ2[230Hz Bass Body Filter]
    EQ2 --> EQ3[910Hz Vocal Mid Filter]
    EQ3 --> EQ4[4kHz Presence Filter]
    EQ4 --> EQ5[14kHz Air Filter]
    EQ5 --> ReverbNode[ConvolverNode / Reverb Space Simulator]
    ReverbNode --> VisualizerNode[AnalyserNode: FFT Data]
    VisualizerNode --> Output[AudioContext.destination: Hardware Speaker]

    subgraph Visualizer UI
        VisualizerNode -.-> Canvas["Canvas Element (Wave Curve / Rounded Bars with Neon Glow)"]
    end
```

### 3. Cloud Synchronization & Profile Personalization Dataflow
When users modify profile settings or audio preferences, updates flow through an auto-debounced sync mechanism in React Context down to the MongoDB backend database.

```mermaid
graph TD
    UI[Settings.jsx / DSPPanel.jsx] -->|Change Preferences / Edit Profile| Context[PlayerContext.jsx]
    Context -->|Debounced 3s Sync| APIClient[api.js]
    APIClient -->|HTTP POST Payload| Backend[server.js: Express/Node Backend]
    Backend -->|Mongoose Save| MongoDB[(MongoDB Atlas: Users / PlayLogs)]
    
    MongoDB -.->|Fetch on Login| Backend
    Backend -.->|HTTP GET Settings / History| APIClient
    APIClient -.->|Hydrate Context| Context
```

---

## 🚀 Feature Matrix

### 1. Cloud Streaming & Discovery
* **JioSaavn API Client (`src/lib/api.js`)**: Fetches high-quality metadata, images, and audio links. Automatically detects and falls back to the highest available bitrates (320kbps / 160kbps).
* **Vector Recommendation Engine (`src/lib/api.js`)**: Integrated with a custom recommendation model hosted at Hugging Face Space (`atharva025-saafy-music-recommender`).
  * `/add-song`: Registers song details in a vector database on playback.
  * `/recommend/{song_id}`: Retrieves content-based nearest neighbors to dynamically populate recommended tracks in the queue.
* **Client-Side API Cache (`src/lib/api.js`)**: Memory-based request cache (up to 200 queries with a 15-minute TTL) to minimize redundant network traffic.

### 2. Studio-Grade DSP Audio Engine
Located in `src/context/PlayerContext.jsx` and configured in `src/components/DSPPanel.jsx`:
* **5-Band Equalizer**: Individual gain sliders at frequency markers: **60Hz, 230Hz, 910Hz, 4kHz, and 14kHz**.
* **Audio Presets**: One-click configurations for *Flat*, *Bass Boost*, *Vocal Boost*, *Acoustic*, and *Treble Boost*.
* **Custom EQ Presets Creator**: Save customized band sliders with a custom name. Synced custom presets are stored in the cloud, appended to the presets dropdown, and editable/deletable via a trash action button.
* **Reverb Simulator**: Convolutional room decay with templates including *Cozy Room*, *Concert Hall*, *Cathedral*, and *Deep Cave*, using adjustable dry/wet mix values.
* **Vocal Reducer (Karaoke Mode)**: Center-channel phase-inversion that isolates side stereo channels to attenuate dominant vocals in real-time.
* **Live Visualizer (`src/components/AudioVisualizer.jsx`)**: Connected to an `AnalyserNode` to render reactive canvas animations. Offers:
  * **Wave Curve**: Oscillating neon Bezier line pulsing to frequency wave amplitudes.
  * **Rounded Bars**: Neon vertical bars pulsing to decibel ranges with dynamic amplitude glow.

### 3. Personalization & Profile Customization
* **Personal Profile Editor**: Custom Display Name and Bio/Tagline.
* **Premium Gradient Avatars**: Pick from 5 high-end background gradients:
  1. *Sunset Glow* (warm orange-red to pink)
  2. *Mystic Purple* (indigo to pink-orange)
  3. *Ocean Breeze* (teal to cyan)
  4. *Forest Mint* (teal to mint green)
  5. *Cosmic Lavender* (purple to rose)
* **Visual Presentation**: Profile gradients and display names automatically populate throughout the app header, user profile dropdown cards, and sidebar layouts.

### 4. Cloud Settings & Recently Played Sync
* **Debounced Cloud Backups**: Equalizer configurations, reverb settings, theme preferences, volume levels, and crossfade duration are automatically backed up to MongoDB 3 seconds after the user stops making adjustments.
* **Database-Backed History**: Replaces local storage history with the MongoDB `PlayLog` database collection (which tracks full song metadata objects). History automatically syncs across different browser sessions.
* **State Hydration**: On app startup or login, the player loads the user's cloud-saved preferences and restores state immediately.

### 5. Sleep Timer
* **Playback Countdown**: Automatically pause music after a set duration.
* **Quick Presets**: Set a timer for 5, 15, 30, 45, or 60 minutes.
* **End of Track Mode**: Pauses playback immediately when the active track finishes, preventing premature cutting.
* **UI Indicator**: Displays active countdown progress in the Settings menu.

### 6. Specialized Liked Songs Playlist
* **Persistent Library Grid**: A virtual "Liked Songs" playlist is automatically generated and prepended to the user's playlists list.
* **Luxury Design**: Styled with a neon purple-to-rose cover gradient with a glowing white heart icon. Shows an ambient radial glow backdrop on the playlist details view.
* **Security Locks**: Rename capabilities and cover art uploads are locked. Hides the "Delete Playlist" option to prevent accidental library deletions.
* **Interactive Removal**: Removing a song from the Liked Songs playlist automatically unlikes it from the MongoDB Favorites database.

### 7. Dual UI Modes
* **Flat Player (`src/components/BasicPlayer.jsx`)**: Modern, dark UI featuring control buttons, sliders, hover menus, settings shortcuts, and collapsible panels.
* **Immersive Player (`src/components/ImmersivePlayer.jsx`)**: Skeuomorphic full-screen cassette deck.
  * **Physics-based Tape Reels**: Spin animations that rotate dynamically based on current playback state.
  * **Color Extraction**: Utilizes `src/utils/colorExtractor.js` to parse album artwork colors and project custom glowing backdrops in real-time.
  * **Synced Lyrics**: Pulls synced timing files using `lrclib-api` to scroll lyrics in lockstep with track progression.

### 8. Local Music Library & ID3 Editor
Located in `src/components/LocalMusicPlayer.jsx` and native modules in `electron-main.js`:
* **Folder Scanning**: Scan directories recursively for `MP3`, `FLAC`, `WAV`, `M4A`, `AAC`, and `OGG` files.
* **Metadata Extraction**: Utilizes `music-metadata` inside the Electron main thread to convert raw binary file data into clean JavaScript metadata objects (extracts album name, artist, cover art, track year).
* **Metadata ID3 Editor (`src/components/MetadataTaggerModal.jsx`)**: Updates tag files on disk using `node-id3`.
* **Database Auto-Tagging**: Matches unidentified local files against the JioSaavn catalog to pull official artwork and release information.
* **Unified Queue**: Seamlessly plays cloud-streamed audio tracks alongside local filesystem tracks in the same queue.

### 9. Smart AI Assistant & External Imports
* **AI Music Assistant (`src/components/AIAssistantModal.jsx`)**: Parses conversational inputs (e.g., *"Rainy Sunday afternoon lofi"* or *"Gym workout energetic pump"*) using a local semantic regex engine. It maps matching keywords to search queries to compile custom playlists.
* **Spotify Public Importer (`src/components/SpotifyImportModal.jsx`)**: Paste public Spotify playlist URLs (`open.spotify.com/playlist/...`). The backend parses track listings and queries the JioSaavn database to map matches into a playable local Saafy playlist.

### 10. Desktop-Specific Features (Electron)
* **System Tray Integration**: Minimize to tray with active "Now Playing" tooltip information, context buttons (Play, Pause, Skip, Prev), mini-player trigger, settings shortcuts, and app termination.
* **Mini-Player (`src/components/MiniPlayer.jsx`)**: Compact, frameless, transparent window positioned on-top. Toggled via global shortcuts.
* **Native Notifications**: Dispatches Windows notifications to highlight song changes.
* **Hardware Media Keys**: Responds to media keys (Play/Pause, Next, Prev) even when minimized.
* **Single Instance Lock**: Restricts application launches to a single active instance.
* **Window Restorer**: Automatically remembers and restores the previous size and position of the app window.

---

## ⚙️ Core Contexts & State Schemas

### `PlayerContext` State
Defined in `src/context/PlayerContext.jsx`. Managed via a `useReducer` pattern:

| State Key | Type | Description |
| :--- | :--- | :--- |
| `currentSong` | `Object \| null` | Formatted active track object. |
| `isPlaying` | `Boolean` | Play/Pause audio status. |
| `queue` | `Array` | Active tracks list inside the play queue. |
| `history` | `Array` | Recently played tracks. |
| `originalQueue` | `Array` | Stores original queue state to restore when toggling Shuffle mode. |
| `volume` | `Number` | Linear volume scalar (range `0.0` to `1.0`). |
| `progress` | `Number` | Current audio playback position in seconds. |
| `duration` | `Number` | Total duration of the current audio track in seconds. |
| `repeatMode` | `String` | Queue looping preference (`'none'`, `'all'`, `'one'`). |
| `shuffleMode` | `Boolean` | Playback order randomizer toggle. |
| `contextQueue` | `Array` | The source collection the active queue was built from. |
| `sleepTimerTimeLeft`| `Number \| null` | Countdown time left in seconds. |
| `sleepTimerType`    | `String \| null` | Sleep timer mode (`'time'`, `'track-end'`, or `null`). |
| `customEqPresets`   | `Array` | Custom saved EQ objects (`{ name, gains }`). |

---

## 🗄️ Backend Architecture & REST API

The backend runs an Express server in [server.js](file:///c:/Programming%20and%20Coding/saafy-new/src/backend/server.js) integrated with MongoDB.

### Mongoose Database Schemas
* **User Schema**: Stores authentication credentials, display profiles, saved custom settings, and custom EQ arrays.
  ```javascript
  {
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    displayName: { type: String },
    bio: { type: String },
    avatarColor: { type: String, default: 'linear-gradient(...)' },
    settings: { type: mongoose.Schema.Types.Mixed, default: {} },
    customEqPresets: [{
      name: { type: String, required: true },
      gains: [{ type: Number, required: true }]
    }]
  }
  ```
* **PlayLog Schema**: Tracks audio analytics and holds full song objects to reconstruct the Recently Played list.
  ```javascript
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    songId: { type: String, required: true },
    songName: { type: String, required: true },
    artistName: { type: String, required: true },
    duration: { type: Number },
    song: { type: mongoose.Schema.Types.Mixed },
    playedAt: { type: Date, default: Date.now }
  }
  ```
* **Favorite Schema**: Tracks liked songs uniquely mapped per user.
  ```javascript
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    songId: { type: String, required: true },
    song: { type: mongoose.Schema.Types.Mixed }
  }
  ```

### API Routes Reference

#### Authentication
* `POST /api/users/register`: Registers a new user.
* `POST /api/users/login`: Authenticates user credentials.

#### Profiles & Settings
* `POST /api/users/update-profile`: Update display name, bio, and chosen avatar gradient color.
* `POST /api/users/settings/sync`: Synchronizes client configurations and presets to the cloud.
* `GET /api/users/settings?userId=...`: Retrieves cloud settings.

#### Favorites (Liked Songs)
* `GET /api/users/favorites?userId=...`: Fetch all liked songs.
* `POST /api/users/favorites/add`: Like a song.
* `POST /api/users/favorites/remove`: Unlike a song.

#### History & Analytics
* `POST /api/analytics/track`: Logs play duration and song metadata object.
* `GET /api/analytics/history?userId=...`: Returns the last 50 played tracks.
* `GET /api/analytics/summary?userId=...`: Returns listening statistics summary.

---

## 🛠️ Developer Setup & Commands

### Prerequisites
* **Node.js**: Version 18 or higher is required.
* **Package Manager**: npm or yarn.

### Environment Setup
Create a `.env` file in the root folder to point to the JioSaavn workers server:
```env
VITE_SAAFY_API_URL=https://saafy-api.atharva070720.workers.dev
# Set this when the frontend is hosted separately from the MongoDB-backed API.
# Leave empty for local Vite development or same-origin Vercel deployment.
VITE_SAAFY_BACKEND_URL=
```

`VITE_SAAFY_API_URL` is only for music search and must not be used for login.
Login and account requests use `VITE_SAAFY_BACKEND_URL` and require a backend
deployment that exposes `/api/users/login` (for example, the Vercel deployment
containing `api/server.js`). In the packaged Electron app, set this variable to
that backend's HTTPS origin before building.

### Script Execution Reference

* **Start Dev Web Server**:
  ```bash
  npm run dev
  ```
  Launches Vite development server on `http://localhost:5173`.

* **Start Desktop App (Dev Mode)**:
  ```bash
  npm run electron:dev
  ```
  Compiles Vite assets and launches Electron with hot-reloading active.

* **Build Production Web Assets**:
  ```bash
  npm run build
  ```
  Outputs optimized static assets to `/dist`.

* **Build Windows Installers**:
  ```bash
  npm run electron:build-win
  ```
  Compiles assets and invokes `electron-builder` to generate an installer (`.exe`) inside `/release`.

---

## ⚠️ Limitations & Notes
* **SSL & Local Files**: In browser environments, loading files via `file://` is blocked due to security policies. Use the **Electron desktop app** to play local directories.
* **Code Signing**: The installer generated via `electron-builder` is unsigned by default. Windows SmartScreen may present a security warning on the first installation run. Users can select "Run anyway" to proceed.
* **Cache Storage Limits**: The IndexedDB LRU manager caps storage at 500MB to avoid browser disk warning flags. Local desktop cached files are stored securely in `electron-store` configurations.

---
*Built with ❤️ by the Saafy Music Team.*
