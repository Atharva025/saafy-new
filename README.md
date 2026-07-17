# 🎵 Saafy - Premium Music Player (Web & Desktop)

Welcome to **Saafy**, a luxury-grade, professional music streaming and local library application. It functions as both a responsive web application and a native Windows desktop app via Electron. 

This repository is built using **React 19**, **Vite 7**, **Tailwind CSS 4**, and **Electron 40**. It delivers frosted-glass visuals, skeuomorphic player states, studio-grade DSP audio manipulation, an AI-powered playlist compiler, and public Spotify playlist imports.

This document is optimized as a **Developer & AI Agent Reference Manual** to provide deep context on the codebase architecture, file layout, API schema, state hooks, and native hooks.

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
│   ├── components/           # UI Modules and Interactive Overlays
│   │   ├── BasicPlayer.jsx   # Flat/Modern bottom player layout (controls, DSP, visualizer hooks)
│   │   ├── ImmersivePlayer.jsx # Cassette deck skeuomorphic screen (lyrics, rotating tapes, color extractor)
│   │   ├── LocalMusicPlayer.jsx # Scanned local library files, directory picker actions
│   │   ├── AIAssistantModal.jsx # Natural Language playlist assistant (semantic regex parsing)
│   │   ├── SpotifyImportModal.jsx # Spotify playlist parser, JioSaavn track matching engine
│   │   ├── AudioVisualizer.jsx # Canvas visualizer renderer (Wave Curve, Rounded Bars modes)
│   │   ├── DSPPanel.jsx      # DSP Controls UI (5-Band sliders, presets, reverb, karaoke toggle)
│   │   ├── QueuePanel.jsx    # Playback queue manager (drag-drop, append/prepend, dynamic recommendations)
│   │   ├── Settings.jsx      # Settings pane (themes, bitrate, caching stats, JSON backup/restore)
│   │   ├── SongList.jsx      # Multi-column song rows and fast context dropdown menu (⋮)
│   │   ├── MetadataTaggerModal.jsx # ID3 tag editor and online databases match lookups
│   │   ├── ErrorBoundary.jsx # Global error boundary to prevent blank white screens
│   │   ├── CategoryRibbon.jsx # Horizontal genre-scrolling ribbon
│   │   ├── UserAuthModal.jsx # User credentials auth modal
│   │   └── UserProfileDropdown.jsx # User stats, settings, and profile info
│   ├── context/              # Global React Context providers
│   │   ├── PlayerContext.jsx # Player engine core, Web Audio context, audio pipeline, queue management
│   │   ├── ThemeContext.jsx  # Dark/Light CSS styling variable controllers
│   │   └── ToastContext.jsx  # Dynamic slide-in status toasts
│   ├── lib/                  # Backend services and hardware modules
│   │   ├── api.js            # Secure wrapper for JioSaavn, Recommender, and local auth endpoints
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
Every audio stream passes through a series of audio nodes managed inside the `PlayerContext` to enable live DSP adjustments before reaching the physical audio output.

```mermaid
graph TD
    AudioElement[Audio Stream / Local File] --> MediaSource[MediaElementAudioSourceNode]
    MediaSource --> KaraokeNode[Vocal Reducer Node: Phase Inversion]
    KaraokeNode --> EQ1[60Hz Filter]
    EQ1 --> EQ2[230Hz Filter]
    EQ2 --> EQ3[910Hz Filter]
    EQ3 --> EQ4[4kHz Filter]
    EQ4 --> EQ5[14kHz Filter]
    EQ5 --> ReverbNode[ConvolverNode / Reverb Space Simulator]
    ReverbNode --> VisualizerNode[AnalyserNode: FFT Data]
    VisualizerNode --> Output[AudioContext.destination: Hardware Speaker]

    subgraph Visualizer UI
        VisualizerNode -.-> Canvas["Canvas Element (Wave Curve / Rounded Bars)"]
    end
```

---

## 🚀 Feature Matrix

### 1. Cloud Streaming & Discovery
* **JioSaavn API Client (`src/lib/api.js`)**: Fetches high-quality metadata, images, and audio links. Automatically detects and falls back to the highest available bitrates.
* **Vector Recommendation Engine (`src/lib/api.js`)**: Integrated with a custom recommendation model hosted at Hugging Face Space (`atharva025-saafy-music-recommender`).
  * `/add-song`: Registers song details in a vector database on playback.
  * `/recommend/{song_id}`: Retrieves content-based nearest neighbors to dynamically populate recommended tracks in the sidebar queue.
* **Client-Side API Cache (`src/lib/api.js`)**: Extends a memory-based request cache (up to 200 queries with a 15-minute TTL) to minimize redundant network traffic.

### 2. Studio-Grade DSP Audio Engine
Located in `src/context/PlayerContext.jsx` and configured in `src/components/DSPPanel.jsx`:
* **5-Band Equalizer**: Individual gain sliders at frequency markers: **60Hz, 230Hz, 910Hz, 4kHz, and 14kHz**.
* **Audio Presets**: One-click configurations for *Flat*, *Bass Boost*, *Vocal Boost*, *Acoustic*, and *Treble Boost*.
* **Reverb Simulator**: Convolutional room decay with templates including *Cozy Room*, *Concert Hall*, *Cathedral*, and *Deep Cave*, using adjustable dry/wet mix values.
* **Vocal Reducer (Karaoke Mode)**: Center-channel phase-inversion that isolates side stereo channels to attenuate dominant vocals in real-time.
* **Live Visualizer (`src/components/AudioVisualizer.jsx`)**: Connected to an `AnalyserNode` to render reactive canvas animations. Offers:
  * **Wave Curve**: Oscillating neon line pulsing to frequency wave amplitudes.
  * **Rounded Bars**: Neon vertical bars pulsing to raw decibel ranges.

### 3. Dual UI Modes
* **Flat Player (`src/components/BasicPlayer.jsx`)**: Modern, dark UI featuring control buttons, sliders, hover menus, settings shortcuts, and collapsible panels.
* **Immersive Player (`src/components/ImmersivePlayer.jsx`)**: Skeuomorphic full-screen cassette deck.
  * **Physics-based Tape Reels**: Spin animations that rotate dynamically based on the current playing status.
  * **Color Extraction**: Utilizes `src/utils/colorExtractor.js` to parse album artwork colors and project custom glowing backdrops in real-time.
  * **Synced Lyrics**: Pulls synced timing files using `lrclib-api` to scroll lyrics in lockstep with track progression.

### 4. Local Music Library & ID3 Editor
Located in `src/components/LocalMusicPlayer.jsx` and native modules in `electron-main.js`:
* **Folder Scanning**: Scan directories recursively for `MP3`, `FLAC`, `WAV`, `M4A`, `AAC`, and `OGG` files.
* **Metadata Extraction**: Utilizes `music-metadata` inside the Electron main thread to convert raw binary file data into clean JavaScript metadata objects (extracts album name, artist, cover art, track year).
* **Metadata ID3 Editor (`src/components/MetadataTaggerModal.jsx`)**: Updates tag files on disk using `node-id3`.
* **Database Auto-Tagging**: Matches unidentified local files against the JioSaavn catalog to pull official artwork and release information.
* **Unified Queue**: Seamlessly plays cloud-streamed audio tracks alongside local filesystem tracks in the same queue.

### 5. Smart AI Assistant & External Imports
* **AI Music Assistant (`src/components/AIAssistantModal.jsx`)**: Parses conversational inputs (e.g., *"Rainy Sunday afternoon lofi"* or *"Gym workout energetic pump"*) using a local semantic regex engine. It maps matching keywords (moods, tempos, artists, languages) to search queries to compile custom playlists.
* **Spotify Public Importer (`src/components/SpotifyImportModal.jsx`)**: Paste public Spotify playlist URLs (`open.spotify.com/playlist/...`). The backend parses track listings and queries the JioSaavn database to map matches into a playable local Saafy playlist.

### 6. Desktop-Specific Features (Electron)
* **System Tray Integration**: Minimize to tray with active "Now Playing" tooltip information, context buttons (Play, Pause, Skip, Prev), mini-player trigger, settings shortcuts, and app termination.
* **Mini-Player (`src/components/MiniPlayer.jsx`)**: Compact, frameless, transparent window positioned on-top. Toggled via global shortcuts.
* **Native Notifications**: Dispatches balloon or toast alerts in Windows to highlight song changes.
* **Hardware Media Keys**: Responds to keyboard keys (Play/Pause, Next Track, Previous Track) even when the application is minimized or unfocused.
* **Single Instance Lock**: Ensures only one instance of Saafy runs on the system at a time.
* **Window Restorer**: Remembers previous dimensions and positions to avoid window jumping.

### 7. Hardened Security & Performance
* **Storage Encryption (`src/lib/encryption.js`)**: Encrypts sensitive user settings, credentials, and playback histories via a secure XOR wrapper before writing to `localStorage`.
* **Input Sanitization (`src/lib/security.js`)**: Filters input fields, escapes HTML characters to block XSS payloads, strips SQL patterns, and prevents null-byte bypasses.
* **Sandboxed Electron context**: Uses `contextIsolation: true` and `sandbox: true` to prevent remote execution bypasses. Only validated API methods are exposed in the bridge.
* **IndexedDB Offline Cache (`src/lib/offlineCache.js`)**: Stores up to **500MB** of audio streaming data locally inside the browser/shell. Features automated Least Recently Used (LRU) cache evictions.

---

## ⚙️ Core Contexts & State Schemas

### 1. `PlayerContext` State
Defined in `src/context/PlayerContext.jsx`. Managed via a `useReducer` pattern:

| State Key | Type | Description |
| :--- | :--- | :--- |
| `currentSong` | `Object \| null` | Formatted active track object. |
| `isPlaying` | `Boolean` | Play/Pause audio element status. |
| `queue` | `Array` | Active tracks list inside the play queue. |
| `history` | `Array` | Recently played tracks (timestamped). |
| `originalQueue` | `Array` | Stores original queue state to restore when toggling Shuffle mode. |
| `volume` | `Number` | Linear volume scalar (range `0.0` to `1.0`). |
| `progress` | `Number` | Current audio playback position in seconds. |
| `duration` | `Number` | Total duration of the current audio track in seconds. |
| `repeatMode` | `String` | Queue looping preference (`'none'`, `'all'`, `'one'`). |
| `shuffleMode` | `Boolean` | Playback order randomizer toggle. |
| `contextQueue` | `Array` | The source collection (album, artist list) the active queue was built from. |

#### Major Reducer Dispatch Actions:
* `'SET_CURRENT_SONG'`: Updates active track and resets timer progress.
* `'SET_PLAYING'`: Controls active playback state.
* `'SET_QUEUE'`: Overwrites active queue.
* `'ADD_TO_QUEUE'`: Appends a track.
* `'SET_VOLUME'`: Adjusts master volume level.
* `'SET_REPEAT_MODE'`: Loops queue.
* `'SET_SHUFFLE_MODE'`: Toggles queue randomization.

---

## 🛠️ Developer Setup & Commands

### Prerequisites
* **Node.js**: Version 18 or higher is required.
* **Package Manager**: npm or yarn.

### Environment Setup
Create a `.env` file in the root folder to point to the JioSaavn workers server:
```env
VITE_SAAFY_API_URL=https://saafy-api.atharva070720.workers.dev
```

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
  Compiles assets and invokes `electron-builder` to generate an installer (`.exe`) and portable build inside `/release`.

* **Lint Source Code**:
  ```bash
  npm run lint
  ```
  Runs ESLint rules across current JavaScript and React source structures.

---

## ⚠️ Limitations & Notes
* **SSL & Local Files**: In browser environments, loading files via `file://` is blocked due to security policies. Use the **Electron desktop app** to play local directories.
* **Code Signing**: The installer generated via `electron-builder` is unsigned by default. Windows SmartScreen may present a security warning on the first installation run. Users can select "Run anyway" to proceed.
* **Cache Storage Limits**: The IndexedDB LRU manager caps storage at 500MB to avoid browser disk warning flags. Local desktop cached files are stored securely in `electron-store` configurations.

---
*Built with ❤️ by the Saafy Music Team. For additional inquiries, review the [IMPLEMENTATION-SUMMARY.md](file:///c:/Programming%20and%20Coding/saafy-new/IMPLEMENTATION-SUMMARY.md) and [README-DESKTOP.md](file:///c:/Programming%20and%20Coding/saafy-new/README-DESKTOP.md).*
