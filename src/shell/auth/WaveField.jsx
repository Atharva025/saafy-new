import { useEffect, useRef } from 'react'

// Each ribbon is a bundle of thin strands that fan out and twist around one travelling wave.
// All shades of the site's ember accent (#ff5a36, hue 11), from deep rust to warm coral.
const RIBBONS = [
  { y: 0.66, amp: 0.27, freq: 1.3, speed: 0.22, from: 11, to: 20, light: 58, spread: 0.13 },
  { y: 0.46, amp: 0.32, freq: 0.9, speed: -0.16, from: 6, to: 11, light: 42, spread: 0.17 },
  { y: 0.27, amp: 0.21, freq: 1.7, speed: 0.12, from: 11, to: 4, light: 34, spread: 0.11 },
  { y: 0.82, amp: 0.17, freq: 2.1, speed: -0.28, from: 22, to: 11, light: 52, spread: 0.09 },
]

/**
 * Full-screen light ribbons. They lean towards the pointer and surge when something
 * is typed (only *that* a key was pressed, never which one).
 */
export function WaveField() {
  const canvas = useRef(null)

  useEffect(() => {
    const el = canvas.current
    const ctx = el.getContext('2d')
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const strands = document.documentElement.dataset.perf === 'low' ? 9 : 22
    let w = 0
    let h = 0
    let frame = 0
    let energy = 0
    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 }

    const draw = (ms) => {
      const t = ms / 1000
      pointer.x += (pointer.tx - pointer.x) * 0.04
      pointer.y += (pointer.ty - pointer.y) * 0.04
      energy *= 0.95

      ctx.globalCompositeOperation = 'source-over'
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'

      for (const r of RIBBONS) {
        const paint = ctx.createLinearGradient(0, 0, w, 0)
        paint.addColorStop(0, `hsla(${r.from}, 92%, ${r.light}%, 0)`)
        paint.addColorStop(0.2, `hsla(${r.from}, 92%, ${r.light}%, 0.45)`)
        paint.addColorStop(0.8, `hsla(${r.to}, 92%, ${r.light + 4}%, 0.45)`)
        paint.addColorStop(1, `hsla(${r.to}, 92%, ${r.light}%, 0)`)
        ctx.strokeStyle = paint

        for (let s = 0; s < strands; s++) {
          const k = s / (strands - 1) - 0.5 // -0.5 .. 0.5 across the ribbon
          ctx.lineWidth = 1.4
          ctx.beginPath()
          for (let x = 0; x <= w + 12; x += 12) {
            const u = x / w
            const phase = u * r.freq * Math.PI * 2 + t * r.speed * Math.PI * 2
            const pull = Math.exp(-(((u - pointer.x) * 4) ** 2)) * (pointer.y - r.y) * 0.3
            const twist = Math.sin(phase * 0.5 + t * 0.35) * r.spread
            const y = r.y + pull + Math.sin(phase + k * 1.6) * r.amp * (0.7 + energy * 0.8) + k * twist * 2.4 + Math.sin(u * 9 - t * 0.9 + s * 0.2) * 0.008
            if (x) ctx.lineTo(x, y * h)
            else ctx.moveTo(x, y * h)
          }
          ctx.stroke()
          // a broad, faint pass along the middle strand reads as glow
          if (s === strands >> 1) {
            ctx.lineWidth = 42
            ctx.globalAlpha = 0.1
            ctx.stroke()
            ctx.globalAlpha = 1
          }
        }
      }
      if (!still) frame = requestAnimationFrame(draw)
    }

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
      w = el.clientWidth
      h = el.clientHeight
      el.width = w * ratio
      el.height = h * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      if (still) draw(4000)
    }
    const move = (e) => { pointer.tx = e.clientX / window.innerWidth; pointer.ty = e.clientY / window.innerHeight }
    const surge = () => { energy = Math.min(1, energy + 0.28) }

    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    if (!still) {
      frame = requestAnimationFrame(draw)
      window.addEventListener('pointermove', move)
      document.addEventListener('input', surge, true)
    }
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('pointermove', move)
      document.removeEventListener('input', surge, true)
    }
  }, [])

  return <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />
}
