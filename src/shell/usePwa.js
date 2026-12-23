import { useSyncExternalStore } from 'react'
import { isDesktop } from '@/lib/desktop'

// Install and update state, for the installable web app (PWA) and the Windows app (Tauri).
// `canInstall` is true only while the browser is offering the install prompt (Chrome, Edge, Android).
// `installed` is true when the app runs in its own window, or was installed from this browser.
// `updateReady` means a new version is waiting; `updateDismissed` only hides the banner for it.
// `updating` is true from choosing Update until the app restarts, and `updateFailed` is set if it doesn't work out.
// The website switches to a new version by itself while it is still opening; the Windows app downloads one in the
// background. Both ask before restarting while you use them.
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

const AUTO_KEY = 'saafy-auto-updated'
/** Just opened and not touched yet, so nothing is interrupted. At most once a minute, so it can never loop. */
function canUpdateNow() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(AUTO_KEY)) < 60_000) return false
    const idle = performance.now() < 60_000
      && !navigator.userActivation?.hasBeenActive
      && !document.getElementById('main-content')?.scrollTop
      && ![...document.querySelectorAll('audio')].some((a) => !a.paused)
      && !document.querySelector('[role="dialog"]')
      && !document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')
    if (idle) sessionStorage.setItem(AUTO_KEY, String(Date.now()))
    return idle
  } catch {
    return false
  }
}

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

/** The Windows app fetches a newer GitHub Release in the background, then offers to restart into it. */
async function startDesktopUpdates() {
  const { check } = await import('@tauri-apps/plugin-updater')
  let found = null
  let looking = false

  const look = async () => {
    if (state.updating || looking) return
    looking = true
    let next = null
    try {
      next = await check()
      if (next && next.version !== found?.version) {
        await next.download()
        if (!state.updating) {
          found?.close().catch(() => {})
          found = next
          next = null
          set({ updateReady: true, updateDismissed: false, updateFailed: false })
        }
      }
    } catch { /* offline, or nothing released yet: the next look tries again */ } finally {
      next?.close().catch(() => {})
      looking = false
    }
  }

  applyUpdateFn = async () => {
    try {
      await found.install() // closes Saafy and opens the new version, so nothing runs after this on success
    } catch {
      set({ updating: false, updateFailed: true })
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
          onNeedRefresh: () => {
            set({ updateReady: true, updateDismissed: false })
            if (canUpdateNow()) applyUpdate()
          },
          onRegisteredSW: (_url, reg) => {
            if (!reg) return
            const look = () => reg.update().catch(() => {})
            look() // browsers can put off their own check for a long time
            keepChecking(look)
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

/** Switches to the waiting version: a reload on the web, a restart in the Windows app. */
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
