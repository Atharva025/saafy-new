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
