# 🎵 Saafy - Premium Music Player

Welcome to **Saafy**, a luxury-grade, professional music streaming web application.

This repository is built using **React 19**, **Vite 7**, and **Tailwind CSS 4**. It delivers frosted-glass visuals, skeuomorphic player states, studio-grade DSP audio manipulation, an AI-powered playlist compiler, public Spotify playlist imports, custom user profiles, sleep timers, custom equalizer presets, and a database-backed cloud synchronization system.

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
├── package.json              # App configuration, scripts, & packages
├── index.html                # Main entry point document for the web app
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
│   │   ├── AIAssistantModal.jsx # Natural Language vibe playlist generator with prompt focus glow rings
│   │   ├── SpotifyImportModal.jsx # Spotify playlist URL parser & JioSaavn track matching engine with brand glow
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
│   │   ├── encryption.js     # AES/XOR storage cryptography wrapper
│   │   ├── offlineCache.js   # IndexedDB offline cache manager
│   │   └── security.js       # XSS filtering, request validators, API rate-limiters
│   └── utils/
│       ├── colorExtractor.js # Extracts average cover art tones to feed player gradient canvases
│       ├── image.js          # Client-side image canvas compressors for playlist cover art
│       └── sessionStorage.js # Playback session history managers
```

---

## 🏗️ Architectural Blueprints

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

### 9. Smart AI Assistant & External Imports
* **AI Music Assistant (`src/components/AIAssistantModal.jsx`)**: Parses conversational inputs (e.g., *"Rainy Sunday afternoon lofi"* or *"Gym workout energetic pump"*) using a local semantic regex engine. It maps matching keywords to search queries to compile custom playlists.
* **Spotify Public Importer (`src/components/SpotifyImportModal.jsx`)**: Paste public Spotify playlist URLs (`open.spotify.com/playlist/...`). The backend parses track listings and queries the JioSaavn database to map matches into a playable local Saafy playlist.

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
containing `api/server.js`). 
### Script Execution Reference

* **Start Dev Web Server**:
  ```bash
  npm run dev
  ```
  Launches Vite development server on `http://localhost:5173`.

* **Build Production Web Assets**:
  ```bash
  npm run build
  ```
  Outputs optimized static assets to `/dist`.

---

## 📲 Installable App (PWA)
Saafy installs from the browser as its own window with its own icon.

* **Install:** use *Install app* in the top bar (or Settings → About). Chrome, Edge and Android show their own install prompt; other browsers get step-by-step instructions (`src/shell/installGuide.js`).
* **Offline:** the app shell loads offline, and album art and the last song search results are kept for a while. Audio is never cached by the service worker. Songs already played are kept by the offline cache in `src/lib/offlineCache.js`.
* **Updates:** a new version waits until you choose *Update* in the small banner, so a song is never cut off.
* **What's new:** after an update, people who used Saafy before see a short tour of the changes, once. To announce a release, add an entry at the top of `src/changelog.js` with a higher version, then deploy. Its version is the one shown in Settings → About.
* **Files:** the manifest and service worker are generated by `vite-plugin-pwa` (see `vite.config.js`). Icons live in `public/icons/`. The service worker only runs in production builds.

---

## 🖥️ Desktop App (Tauri)
The same web app in a native Windows window, in `src-tauri/`. It has its own title bar, a tray icon (closing the window keeps the music playing; use *Quit* in the tray menu), hardware media keys, one running copy at a time, and remembers its window size.

* **Needs:** Rust (`rustup`), the Visual Studio C++ build tools, and WebView2 (already part of Windows 11).
* **Run:** `npm run desktop:dev`
* **Installer:** `npm run desktop:build` writes a Windows installer under `src-tauri/target/release/bundle/nsis/`. It needs no signing key.
* **Updates:** the app looks for a newer GitHub Release at startup, every hour, and when you come back to it. *Update* in the banner (or Settings → About) downloads it, checks its signature, installs it and restarts Saafy. Nothing is downloaded before that. The code is in `src/shell/usePwa.js`.
* **Download button:** Settings → About and the install dialog offer *Download for Windows* to Windows browsers once a release exists (`src/shell/windowsApp.js`).
* **Version:** the first entry of `src/changelog.js` decides it. `npm run release:version` copies it into `package.json`, where `src-tauri/tauri.conf.json` reads it. `desktop:build` does this for you.
* **Server:** the desktop build is bundled, so it calls the live server set in `.env.desktop`. The server allows the desktop window's origin (`tauri.localhost`) and sets the sign-in cookie as `SameSite=None; Secure` for it.

### Set up signing (once)
Installed apps only accept updates signed with your key. Run these in PowerShell, in the project folder.

1. Create the key pair and choose a password:
   ```powershell
   npx tauri signer generate -w "$HOME\.tauri\saafy.key"
   ```
2. Copy the public key, and paste it between the quotes of `plugins.updater.pubkey` in `src-tauri/tauri.conf.json`. It is safe to commit:
   ```powershell
   Get-Content -Raw "$HOME\.tauri\saafy.key.pub" | Set-Clipboard
   ```
3. Copy the private key:
   ```powershell
   Get-Content -Raw "$HOME\.tauri\saafy.key" | Set-Clipboard
   ```
4. On GitHub, open **Settings → Secrets and variables → Actions → New repository secret** and add:
   * `TAURI_SIGNING_PRIVATE_KEY`: the private key you just copied
   * `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: the password from step 1
5. Back up `saafy.key` and its password somewhere safe, and never commit them. If they are lost, installed apps can no longer update and everyone has to reinstall by hand.

### Releasing
1. Add an entry with a higher version at the top of `src/changelog.js`.
2. Run `npm run release:version`, then commit and push.
3. Tag that commit with the same version and push the tag:
   ```powershell
   git tag v1.1.0
   ```
   ```powershell
   git push origin v1.1.0
   ```

`.github/workflows/release.yml` then builds and signs the installer and publishes the release with the installer and `latest.json`, the file installed apps check. It stops early if the tag, changelog, `package.json` or signing key don't match. If a secret was missing, add it and re-run the job from the Actions tab.

The installer has no Windows code-signing certificate, so SmartScreen may warn people who download it from the website.

---

## ⚠️ Limitations & Notes
* **Cache Storage Limits**: The IndexedDB LRU manager caps storage at 500MB to avoid browser disk warning flags.

---
*Built with ❤️ by the Saafy Music Team.*
