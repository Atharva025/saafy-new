import { useSyncExternalStore } from 'react'
import { isDesktop } from '@/lib/desktop'

// Install and update state, for the installable web app (PWA) and the Windows app (Tauri).
// `canInstall` is true only while the browser is offering the install prompt (Chrome, Edge, Android).
// `installed` is true when the app runs in its own window, or was installed from this browser.
// `updateReady` means a new version is waiting; `updateDismissed` only hides the banner for it.
// `updating` is true from choosing Update until the app restarts. In the Windows app the new version is
// downloaded at that point, so `updateProgress` counts to 100 and `updateFailed` is set if it doesn't work out.
// `guideOpen` shows the manual install steps, for browsers without an install prompt.

const inStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true)

const INSTALLED_KEY = 'saafy-installed'
const installedHere = () => {
  try { return localStorage.getItem(INSTALLED_KEY) === '1' } catch { return false }
}
const rememberInstalled = (yes) => {
  try {
    if (yes) localStorage.setItem(INSTALLED_KEY, '1')
    else localStorage.removeItem(INSTALLED_KEY)
  } catch { /* private mode */ }
}
const isInstalled = () => isDesktop || inStandalone() || installedHere()

let state = {
  canInstall: false,
  installed: isInstalled(),
  updateReady: false,
  updateDismissed: false,
  updating: false,
  updateProgress: null,
  updateFailed: false,
  guideOpen: false,
}
const listeners = new Set()
const set = (patch) => {
  const next = { ...state, ...patch }
  if (Object.keys(patch).every((k) => next[k] === state[k])) return
  state = next
  listeners.forEach((l) => l())
}

let deferredPrompt = null
let applyUpdateFn = null
let started = false

// Look for a new version every hour while the app stays open, and when coming back to it:
// an installed app can sit in the background for days, where timers barely run.
function keepChecking(look) {
  let checked = Date.now()
  const check = () => { checked = Date.now(); look() }
  setInterval(check, 60 * 60 * 1000)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - checked > 10 * 60 * 1000) check()
  })
}

/** The Windows app asks GitHub Releases for a newer version. It is only downloaded once you choose Update. */
async function startDesktopUpdates() {
  const { check } = await import('@tauri-apps/plugin-updater')
  let found = null

  const look = async () => {
    if (state.updating) return
    try {
      const next = await check()
      if (!next) return
      if (state.updating || next.version === found?.version) {
        next.close().catch(() => {})
        return
      }
      found?.close().catch(() => {})
      found = next
      set({ updateReady: true, updateDismissed: false, updateFailed: false })
    } catch { /* offline, or nothing released yet */ }
  }

  applyUpdateFn = async () => {
    let size = 0
    let done = 0
    try {
      // The installer closes Saafy and opens the new version, so nothing runs after this on success.
      await found.downloadAndInstall(({ event, data }) => {
        if (event === 'Started') size = data.contentLength || 0
        if (event === 'Progress' && size) {
          done += data.chunkLength
          set({ updateProgress: Math.min(100, Math.floor((done / size) * 100)) })
        }
      })
    } catch {
      set({ updating: false, updateProgress: null, updateFailed: true })
    }
  }

  look()
  keepChecking(look)
}

/** Call once at startup: registers the service worker (production only) and listens for the install prompt. */
export function startPwa() {
  if (started || typeof window === 'undefined') return
  started = true

  if (isDesktop) { // already the installed app
    if (import.meta.env.PROD) startDesktopUpdates().catch(() => { /* the app works without updates */ })
    return
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // we show our own button instead of the browser's mini-bar
    deferredPrompt = e
    rememberInstalled(false) // the browser only offers this while the app is not installed
    set({ canInstall: true, installed: isInstalled() })
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    rememberInstalled(true)
    set({ canInstall: false, installed: true, guideOpen: false })
  })
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', () => set({ installed: isInstalled() }))

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    import('virtual:pwa-register')
      .then(({ registerSW }) => {
        applyUpdateFn = registerSW({
          onNeedRefresh: () => set({ updateReady: true, updateDismissed: false }),
          onRegisteredSW: (_url, reg) => {
            if (reg) keepChecking(() => reg.update().catch(() => {}))
          },
        })
      })
      .catch(() => { /* the app works without offline support */ })
  }
}

/** Opens the browser's install prompt, or our own steps where there is none. Resolves true if the user accepted. */
export async function installApp() {
  if (!deferredPrompt) {
    set({ guideOpen: true })
    return false
  }
  deferredPrompt.prompt()
  const { outcome } = await deferredPrompt.userChoice
  deferredPrompt = null
  set({ canInstall: false })
  return outcome === 'accepted'
}

/** Switches to the waiting version: a reload on the web, a download and restart in the Windows app. */
export function applyUpdate() {
  if (state.updating) return
  set({ updating: true, updateFailed: false, updateDismissed: false })
  // The plugin skips the reload if this tab was opened before any service worker was in control (a first visit).
  navigator.serviceWorker?.addEventListener('controllerchange', () => window.location.reload(), { once: true })
  applyUpdateFn?.(true)
}
export const dismissUpdate = () => set({ updateDismissed: true })
export const closeInstallGuide = () => set({ guideOpen: false })

const subscribe = (cb) => { listeners.add(cb); return () => listeners.delete(cb) }
export const usePwa = () => useSyncExternalStore(subscribe, () => state, () => state)
