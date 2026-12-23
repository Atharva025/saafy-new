import { useSyncExternalStore } from 'react'

// The Saafy desktop app (Tauri) runs this same web app inside a native window.
// Everything here is a no-op in a normal browser.

// In development, localStorage 'saafy-desktop-preview' = '1' shows the desktop layout in a normal browser tab.
export const isDesktop = typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window ||
  (import.meta.env.DEV && window.localStorage.getItem('saafy-desktop-preview') === '1'))

/** Tray menu and hardware media keys arrive as one event. `handlers` maps toggle / next / previous to actions. */
export async function onMediaControl(handlers) {
  if (!isDesktop) return () => {}
  const { listen } = await import('@tauri-apps/api/event')
  return listen('media-control', (e) => handlers[e.payload]?.())
}

export async function appWindow() {
  const { getCurrentWindow } = await import('@tauri-apps/api/window')
  return getCurrentWindow()
}

// ── the window as an app rather than a browser page (commands are in src-tauri/src/lib.rs) ──

async function call(command, args) {
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke(command, args)
}

const TRAY_KEY = 'saafy-close-to-tray'
export const closesToTray = () => {
  try { return localStorage.getItem(TRAY_KEY) !== '0' } catch { return true }
}
export function setClosesToTray(on) {
  try { localStorage.setItem(TRAY_KEY, on ? '1' : '0') } catch { /* lasts until Saafy quits */ }
  call('set_close_to_tray', { on }).catch(() => {})
}

export const opensAtStartup = () => call('opens_at_startup').catch(() => false)
/** Resolves to what Windows ended up with, which is what the switch should show. */
export const setOpensAtStartup = (on) => call('set_opens_at_startup', { on }).then(() => on).catch(opensAtStartup)

// Reload, print, save, find, downloads, view source: things a browser does and a music player doesn't.
const isBrowserKey = (e) => {
  const key = e.key.toLowerCase()
  if (['f3', 'f5', 'f7'].includes(key)) return true
  return (e.ctrlKey || e.metaKey) && !e.altKey && (e.shiftKey ? 'rgi' : 'rpsfgjuo').includes(key) && key.length === 1
}

/** Call once at startup. */
export function startDesktop() {
  // Text you can edit or select keeps its Cut / Copy / Paste menu.
  window.addEventListener('contextmenu', (e) => {
    if (!e.target.closest?.('input, textarea, [contenteditable], [data-selectable], .sf-selectable')) e.preventDefault()
  })
  if (import.meta.env.PROD) window.addEventListener('keydown', (e) => { if (isBrowserKey(e)) e.preventDefault() })
  // Dropping a file would otherwise replace the app with that file.
  for (const type of ['dragover', 'drop']) window.addEventListener(type, (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault() })

  // The taskbar, Alt-Tab and the tray show the song.
  const title = () => call('set_title', { title: document.title || 'Saafy' }).catch(() => {})
  new MutationObserver(title).observe(document.head, { childList: true, subtree: true, characterData: true })
  title()

  call('set_close_to_tray', { on: closesToTray() }).catch(() => {})
  // The window starts hidden and appears once there is something in it. (Animation frames don't run while hidden.)
  setTimeout(() => call('ready').catch(() => {}), 60)
}

// ── the mini player: a second window (src/widget) that shows while Saafy is minimised ──

const WIDGET_KEY = 'saafy-mini-player'
const readWidget = () => {
  try { return localStorage.getItem(WIDGET_KEY) !== '0' } catch { return true }
}
let widgetWanted = readWidget()
const widgetListeners = new Set()
export function setWidgetWanted(on) {
  widgetWanted = on
  try { localStorage.setItem(WIDGET_KEY, on ? '1' : '0') } catch { /* lasts until Saafy quits */ }
  widgetListeners.forEach((l) => l())
}
const watchWidget = (l) => { widgetListeners.add(l); return () => widgetListeners.delete(l) }
export const useWidgetWanted = () => useSyncExternalStore(watchWidget, () => widgetWanted)

/** Whether minimising should bring up the mini player. Its window is created the first time this is true. */
export const setWidgetReady = (on) => call('set_widget', { on }).catch(() => {})
export async function sendWidgetState(state) {
  try {
    const { emitTo } = await import('@tauri-apps/api/event')
    await emitTo('widget', 'widget-state', state)
  } catch { /* not running inside the desktop shell */ }
}
export async function onWidgetControl(handler) {
  try {
    const { listen } = await import('@tauri-apps/api/event')
    return await listen('widget-control', (e) => handler(e.payload))
  } catch {
    return () => {}
  }
}
