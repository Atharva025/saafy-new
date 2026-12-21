import { useSyncExternalStore } from 'react'
import { isDesktop } from '@/lib/desktop'

// Install and update state for the installable app (PWA).
// `canInstall` is true only while the browser is offering the install prompt (Chrome, Edge, Android).
// `installed` is true when the app is already running in its own window.

const inStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true)

let state = { canInstall: false, installed: inStandalone(), updateReady: false }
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

/** Call once at startup: registers the service worker (production only) and listens for the install prompt. */
export function startPwa() {
  if (started || typeof window === 'undefined') return
  started = true

  if (isDesktop) return // already the installed app

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // we show our own button instead of the browser's mini-bar
    deferredPrompt = e
    set({ canInstall: true })
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    set({ canInstall: false, installed: true })
  })
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', (e) => set({ installed: e.matches }))

  if (import.meta.env.PROD && !isDesktop && 'serviceWorker' in navigator) {
    import('virtual:pwa-register')
      .then(({ registerSW }) => {
        applyUpdateFn = registerSW({
          onNeedRefresh: () => set({ updateReady: true }),
          onRegisteredSW: (_url, reg) => {
            // look for a new version every hour while the app stays open
            if (reg) setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000)
          },
        })
      })
      .catch(() => { /* the app works without offline support */ })
  }
}

/** Opens the browser's install dialog. Resolves true if the user accepted. */
export async function installApp() {
  if (!deferredPrompt) return false
  deferredPrompt.prompt()
  const { outcome } = await deferredPrompt.userChoice
  deferredPrompt = null
  set({ canInstall: false })
  return outcome === 'accepted'
}

/** Switches to the waiting version and reloads. */
export const applyUpdate = () => applyUpdateFn?.(true)
export const dismissUpdate = () => set({ updateReady: false })

const subscribe = (cb) => { listeners.add(cb); return () => listeners.delete(cb) }
export const usePwa = () => useSyncExternalStore(subscribe, () => state, () => state)
