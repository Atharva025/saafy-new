import { useSyncExternalStore } from 'react'

// `navigator.onLine` is only a hint: browsers report "offline" wrongly with VPNs, virtual network
// adapters and while switching device emulation. So "offline" is never taken from it alone. It has to
// be confirmed twice, with real requests to both this site and the music service, and it clears itself.

const API = `${import.meta.env.VITE_SAAFY_API_URL || 'https://saafy-api.atharva070720.workers.dev'}/`
const SELF = `${import.meta.env.BASE_URL || '/'}logo.svg`

let state = { online: true, why: '' }
const listeners = new Set()
const set = (next) => {
  if (next.online === state.online && next.why === state.why) return
  state = next
  listeners.forEach((l) => l())
}

const reach = (url) =>
  fetch(`${url}${url.includes('?') ? '&' : '?'}_=${Date.now()}`, { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(6000) })
    .then(() => '', (err) => `${url.startsWith('http') ? 'music service' : 'this site'}: ${err?.name || 'failed'}`)

let running = false
let retry = null
async function verify() {
  if (running) return
  running = true
  clearTimeout(retry)
  const failures = []
  // either one answering means there is a connection
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const results = await Promise.all([reach(SELF), reach(API)])
    failures.length = 0
    failures.push(...results.filter(Boolean))
    if (failures.length < results.length) break
    if (attempt === 0) await new Promise((r) => setTimeout(r, 2500))
  }
  running = false
  const down = failures.length === 2 && !navigator.onLine
  if (down) console.warn('[saafy] offline:', failures.join('; '))
  set({ online: !down, why: down ? failures.join('; ') : '' })
  if (down) retry = setTimeout(verify, 6000)
}

let started = false
function start() {
  if (started) return
  started = true
  let settle = null
  window.addEventListener('offline', () => { clearTimeout(settle); settle = setTimeout(verify, 1500) })
  window.addEventListener('online', () => { clearTimeout(settle); verify() })
  // coming back to the tab or resizing is a good moment to clear a banner that has gone stale
  document.addEventListener('visibilitychange', () => { if (!state.online && !document.hidden) verify() })
  window.addEventListener('resize', () => { if (!state.online) verify() })
  if (!navigator.onLine) verify()
}

const subscribe = (cb) => {
  start()
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** true unless this device really cannot reach the internet. */
export const useOnline = () => useSyncExternalStore(subscribe, () => state.online, () => true)
export const useOfflineReason = () => useSyncExternalStore(subscribe, () => state.why, () => '')
export const checkConnection = () => verify()
