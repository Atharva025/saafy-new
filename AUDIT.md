# Saafy — Project Audit (2026-11-09)

Scope: whole repo at `main` (incl. uncommitted changes). Method: static review, `eslint`, `vite build`, `npm audit`, targeted greps. Nothing was modified. Dynamic/visual testing in a browser has NOT been done yet.

## 1. What it is
React 19 + Vite 7 + Tailwind 4 SPA (HashRouter), wrapped in Electron 40 for Windows, with a hand-rolled Node backend (`src/backend/server.js`, ~1,650 lines) used as Vite middleware in dev and as a Vercel function (`api/server.js`) in prod. MongoDB via Mongoose. Music data comes from a JioSaavn proxy hosted on a Cloudflare Worker.
Features: player, immersive "cassette" player, DSP/EQ, queue, search, artists, discover/for-you, stats, local library + ID3 tagging, Spotify import, AI playlist modal, accounts + cloud sync.

## 2. Headline findings (priority order)

### Critical / High — security
| # | Finding | Where |
|---|---|---|
| S1 | **Hard-coded JWT fallback secret** (`'saafy-super-secret-key-12345'`) if `JWT_SECRET` is unset → anyone can forge tokens. Must fail hard instead. | `server.js:26` |
| S2 | **Unauthenticated `GET /api/users`** returns every user document (only `password` excluded — emails, tokens/reset fields, etc. likely exposed). | `server.js:878` |
| S3 | **`Access-Control-Allow-Origin: *`** on all API routes, including cookie/auth routes. | `server.js:439` |
| S4 | **Refresh token reused as the API credential** (`update-profile` reads the `refreshToken` cookie). No separate short-lived access token on these routes; cookie is `SameSite=Lax` with no CSRF protection on POSTs. | `server.js:~705–715`, 683 |
| S5 | **Google sign-in doesn't check `aud`** of the tokeninfo response, so a Google token minted for *any* other app is accepted. Credential is also interpolated unescaped into the URL. | `server.js:762` |
| S6 | **Open proxy path**: `/api/saavn/proxy?path=` is concatenated onto the upstream host (and used as a DB cache key) with no allow-list/length limit → cache poisoning/abuse of your Worker + Mongo. Spotify import also fetches user-supplied cover URLs (`:1617`, SSRF-ish). | `server.js:464–486, 1617` |
| S7 | 11 `npm audit` vulns (8 high, 3 moderate) in prod deps, incl. `react-router-dom` ≤7.11 and `source-map-js`. `npm audit fix` is available. | `package.json` |
| S8 | `simpleEncrypt` is XOR with a **hard-coded key in the bundle** and silently falls back to plaintext on error. Fine for obfuscation, but must not be described/used as security. | `lib/encryption.js` |
| S9 | CSP allows `script-src 'unsafe-inline'`; `style-src 'unsafe-inline'` (needed today because of ~900 inline `style={{}}`). | `index.html:11` |

Good: bcrypt password hashing w/ legacy hash migration, HttpOnly refresh cookie (Secure in prod), Mongo-backed rate limiting on login/register, Electron `contextIsolation`/`nodeIntegration:false`/`sandbox`, `.env` git-ignored.
To verify: that no real secrets were ever committed (`scratch/get-spotify-token.js` matched a secret-like pattern; looks like a placeholder check only). Run a git-history secret scan before the repo goes public.

### High — architecture / maintainability
- **Monolith files.** `App.jsx` is **4,140 lines / 186 KB** and contains HomePage, routing, many inline sub-components and most styling. Also `DiscoverSection` (118 KB), `PlayerContext` (113 KB, 2,800 lines), `ImmersivePlayer` (96 KB), `SongList` (66 KB), `Settings` (60 KB). Almost impossible to restyle safely as-is — **this is the main blocker for the revamp.**
- **Styling is 3 systems at once:** Tailwind 4 (installed but barely used), a 56 KB `index.css`, and ~900 inline `style={{}}` objects (261 in App.jsx alone), plus JS-string style files (`forYouStyles.js`, `immersivePlayerStyles.js`, `forYouTokens.js`). No single design-token source of truth; "luxury glassmorphism/cassette" aesthetic is hard-coded everywhere.
- **Single 969 KB JS bundle** (252 KB gzip), no route-level code splitting (no `React.lazy`/`Suspense`). Build warns about it and about `api.js` being both statically and dynamically imported.
- **Backend is one giant `if (method && pathname)` chain** in one file with hand-written JWT, body parsing, routing. No validation layer, no tests, no router. Backend code lives under `src/` and is imported by `vite.config.js`, so it ships in the frontend source tree.
- **Two feature dirs mid-refactor** (uncommitted): `components/for-you/` (20 files) and `immersive-player/` (styles only) — started but not wired consistently.
- **Duplicated/unclear responsibilities:** `BasicPlayer` vs `MiniPlayer` vs `ImmersivePlayer`; `BasicSearch`; `LocalMusicPlayer` vs main player; `DiscoverSection` vs `for-you/*`.

### Medium — quality
- **ESLint: 251 problems (237 errors, 14 warnings).** Breakdown: 108 `no-undef` (mostly Node scripts/`scratch` lacking node globals config), 87 `no-unused-vars`, 24 `no-empty`, **6 `react-hooks/rules-of-hooks` (real bugs risk)**, 14 `exhaustive-deps`, 4 `react-refresh/only-export-components`.
- **No tests at all.** `test-api.js`, `test-song-api.js`, `scratch_test.js`, `scratch/*` are ad-hoc scripts committed in the repo root.
- ~100 `console.log/error` calls in `src`.
- Repo clutter: `scratch/` (incl. scraped Spotify HTML/JSON), root test scripts, `remove-transparency.ps1`, 3 overlapping docs (`IMPLEMENTATION-SUMMARY.md`, `README-DESKTOP.md`, `PLAYLIST_STORAGE.md`) + `scripts/README*.md` ×3. `public/logo.png` and `icon.png` are the same size (27,733 lines of PNG — check they're not oversized).
- `vercel.json` has no security headers/cache headers; `package.json` description says "desktop music player for Windows" though it also deploys to the web; `author: "Saafy Team"`, no `engines`.
- `postinstall: electron-builder install-app-deps` runs for web/Vercel installs too (slow, fragile).
- `@tailwindcss/postcss` and `postcss` are in `dependencies` rather than dev.
- Dependency on a third-party unofficial API (JioSaavn via your own Cloudflare Worker, `saavn.dev`) — **legal/ToS and availability risk** for a public product. Worker URL is hard-coded in 3 places.

### UX / design (for the revamp)
- Visual identity currently = heavy glassmorphism + skeuomorphic cassette + neon glows + bouncy springs. Reads as "demo/showcase" rather than a mature music product. The README itself frames the design around those effects.
- Navigation is a HashRouter with only 6 routes: **Home, Artist, Artists, Settings, Local Music, Stats.** Missing music-first IA: Library (liked/playlists/albums/artists), Album page, Playlist page, Search results page, Genre/Mood browse, Queue as a page, Radio. Playlists/favorites appear to live inside modals/panels rather than first-class pages.
- No album entity/route at all (only songs and artists) — a core music concept.
- Accessibility: only ~50 `aria-label`/`alt` occurrences for 38 `<img>` + many icon buttons; heavy `backdrop-filter`/blur on many layers (perf on low-end GPUs); need to check keyboard focus order, contrast in light theme, reduced-motion support.
- Responsive helpers exist (`useResponsive`, `utils/responsive.js`) but layout is driven by inline JS rather than CSS breakpoints.

## 3. Recommended revamp plan

**Phase 0 – Safety net (1–2 days)**
1. Fix S1–S7 (fail-fast secrets, auth on `/api/users`, CORS allow-list, short-lived access token + refresh rotation, verify Google `aud`, allow-list proxy paths, `npm audit fix`).
2. Fix the 6 `rules-of-hooks` errors; configure ESLint node globals for scripts; delete/move `scratch/` and root test scripts.
3. Add Vitest + a handful of smoke tests (player reducer logic, api wrapper, auth routes).

**Phase 1 – Foundation (design system)**
4. Single token file (CSS variables via Tailwind 4 `@theme`): colour, type scale, spacing, radius, elevation, motion. Pick a restrained, music-first look (dark-first, album-art-driven accents, flat surfaces, limited blur, one accent colour).
5. Build primitives: Button, IconButton, Card, TrackRow, Shelf, Tabs, Modal/Sheet, Slider, Skeleton, Tooltip. Remove inline style objects as screens migrate.

**Phase 2 – Structure**
6. Split `App.jsx` into `routes/`, `layout/` (Sidebar, TopBar, PlayerBar), `pages/`. Add `React.lazy` per route; `manualChunks` for react/framer-motion.
7. Split `PlayerContext` into audio engine (non-React class), queue store, and UI state. Consider Zustand.
8. Move backend to its own `server/` folder with a router, validation (zod) and `/api/v1`.

**Phase 3 – Music-first product**
9. New IA: Sidebar (Home, Search, Library) + persistent bottom player + right "Now Playing/Queue" panel. Pages: Home, Search, Album, Artist, Playlist, Liked Songs, Library, Genre/Mood, Stats, Settings, Local files.
10. Now-Playing view with lyrics + artwork (keep immersive, but replace the cassette skeuomorphism with a cleaner full-screen view).
11. A11y pass (focus rings, ARIA for player controls, `prefers-reduced-motion`, contrast ≥ 4.5:1), perf pass (virtualised lists, image sizing, drop heavy blur).

## 4. Decisions needed before the revamp
1. **Platforms:** keep Electron desktop + web, or drop one?
2. **Data source:** keep unofficial JioSaavn, or move to a licensed/official source?
3. **Visual direction:** e.g. Spotify/Apple-Music-like clean dark, editorial/vinyl-inspired, or minimal light-first?
4. **Backend:** keep Mongo + custom auth, or move to a managed auth provider?
5. **Scope of AI assistant / Spotify import / DSP:** keep all, or trim?
