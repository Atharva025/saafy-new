import { useEffect } from 'react'

const KEY = 'saafy_perf'

/**
 * Watches real frame times for a couple of seconds after load. If the device
 * can't hold ~40fps it switches the glass blur off (html[data-perf="low"]), so
 * weak phones and old laptops stay smooth while capable ones keep the full look.
 * The verdict is remembered so the next visit starts in the right mode.
 */
export function usePerfProbe() {
  useEffect(() => {
    const root = document.documentElement
    let saved = null
    try { saved = localStorage.getItem(KEY) } catch { /* private mode */ }
    // a device must look slow on two visits in a row before it starts in low mode
    if (saved === 'low2') root.dataset.perf = 'low'

    let raf = 0
    let last = 0
    let slow = 0
    let frames = 0
    let timer = 0
    const tick = (t) => {
      if (document.hidden) { last = 0; raf = requestAnimationFrame(tick); return }
      if (last) {
        frames += 1
        const dt = t - last
        if (dt > 28 && dt < 500) slow += 1 // ignore long stalls (tab switches)
      }
      last = t
      raf = requestAnimationFrame(tick)
    }
    const start = () => { raf = requestAnimationFrame(tick); timer = setTimeout(finish, 3000) }
    const finish = () => {
      cancelAnimationFrame(raf)
      if (frames < 40) return
      const low = slow / frames > 0.25
      if (low) root.dataset.perf = 'low'
      else delete root.dataset.perf
      try { localStorage.setItem(KEY, !low ? 'ok' : saved === 'low' || saved === 'low2' ? 'low2' : 'low') } catch { /* ignore */ }
    }
    const idle = setTimeout(start, 4000) // let first paint and data fetches settle
    return () => { clearTimeout(idle); clearTimeout(timer); cancelAnimationFrame(raf) }
  }, [])
}
