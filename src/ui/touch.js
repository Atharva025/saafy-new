import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

// Must match the `phone` variant in index.css.
const PHONE = '(max-width: 703.98px) and (min-height: 520.02px), (max-width: 703.98px) and (orientation: portrait)'

export function useMedia(query) {
  const subscribe = useCallback((notify) => {
    const list = window.matchMedia(query)
    list.addEventListener('change', notify)
    return () => list.removeEventListener('change', notify)
  }, [query])
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}

/** A phone held upright: bottom tabs, sheets instead of pop-ups. */
export const useIsPhone = () => useMedia(PHONE)

/**
 * Pull a layer down to close it. Spread the returned handlers on the part you can grab;
 * `target` is the element that moves. Taps on buttons inside still work.
 */
export function useSwipeDown(onClose, target) {
  const drag = useRef(null)

  const settle = (e) => {
    const d = drag.current
    drag.current = null
    const el = target.current
    if (!d?.moving || !el) return
    const dy = Math.max(0, e.clientY - d.y)
    const speed = dy / Math.max(1, e.timeStamp - d.time)
    const close = e.type !== 'pointercancel' && (dy > 140 || (dy > 40 && speed > 0.6))
    el.style.transition = 'transform 220ms cubic-bezier(0.2, 0, 0, 1)'
    el.style.transform = close ? 'translateY(100%)' : ''
    setTimeout(() => {
      if (close) onClose()
      el.style.transition = ''
      el.style.transform = ''
    }, close ? 200 : 220)
  }

  return {
    onPointerDown: (e) => {
      if (e.pointerType === 'mouse' || !e.isPrimary) return
      drag.current = { x: e.clientX, y: e.clientY, time: e.timeStamp, moving: false }
    },
    onPointerMove: (e) => {
      const d = drag.current
      const el = target.current
      if (!d || !el) return
      const dy = e.clientY - d.y
      if (!d.moving) {
        if (Math.abs(e.clientX - d.x) > 12) { drag.current = null; return }
        if (dy < 8) return
        d.moving = true
        e.currentTarget.setPointerCapture(e.pointerId)
        el.style.animation = 'none'
        el.style.transition = 'none'
      }
      el.style.transform = `translateY(${Math.max(0, dy)}px)`
    },
    onPointerUp: settle,
    onPointerCancel: settle,
    style: { touchAction: 'none' },
  }
}

const EDGE = 72 // px from the top or bottom of the list where it starts to scroll

/**
 * Drag to reorder that works with a finger as well as a mouse.
 * Rows must be <li> of equal height. Spread handle(i) on the grip and row(i) on the <li>.
 */
export function useDragSort(count, onMove) {
  const [drag, setDrag] = useState(null) // { from, to, dy, step }
  const stop = useRef(null)
  useEffect(() => () => stop.current?.(), [])

  const begin = (i) => (e) => {
    if (e.button || !e.isPrimary) return
    e.preventDefault()
    const grip = e.currentTarget
    const li = grip.closest('li')
    const sibling = li.nextElementSibling || li.previousElementSibling
    const step = sibling ? Math.abs(sibling.offsetTop - li.offsetTop) : li.offsetHeight
    let scroller = li.parentElement
    while (scroller && !(scroller.scrollHeight > scroller.clientHeight && /auto|scroll/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement
    const startY = e.clientY
    const startScroll = scroller?.scrollTop || 0
    let y = startY
    let to = i
    let frame = 0

    const tick = () => {
      if (scroller) {
        const box = scroller.getBoundingClientRect()
        if (y < box.top + EDGE) scroller.scrollTop -= 8
        else if (y > box.bottom - EDGE) scroller.scrollTop += 8
      }
      const lowest = -i * step
      const highest = (count - 1 - i) * step
      const dy = Math.min(highest, Math.max(lowest, y - startY + (scroller?.scrollTop || 0) - startScroll))
      to = i + Math.round(dy / step)
      setDrag((d) => (d && d.dy === dy && d.to === to ? d : { from: i, to, dy, step }))
      frame = requestAnimationFrame(tick)
    }
    const follow = (ev) => { y = ev.clientY }
    const finish = (ev) => {
      stop.current?.()
      setDrag(null)
      if (ev.type === 'pointerup' && to !== i) onMove(i, to)
    }
    stop.current = () => {
      cancelAnimationFrame(frame)
      grip.removeEventListener('pointermove', follow)
      grip.removeEventListener('pointerup', finish)
      grip.removeEventListener('pointercancel', finish)
      stop.current = null
    }
    grip.setPointerCapture(e.pointerId)
    grip.addEventListener('pointermove', follow)
    grip.addEventListener('pointerup', finish)
    grip.addEventListener('pointercancel', finish)
    frame = requestAnimationFrame(tick)
  }

  const row = (i) => {
    if (!drag) return undefined
    if (i === drag.from) return { transform: `translateY(${drag.dy}px)`, position: 'relative', zIndex: 2 }
    const passed = i > drag.from && i <= drag.to ? -1 : i < drag.from && i >= drag.to ? 1 : 0
    return { transform: `translateY(${passed * drag.step}px)`, transition: 'transform 160ms cubic-bezier(0.2, 0, 0, 1)' }
  }

  return { dragging: drag?.from ?? -1, row, handle: (i) => ({ onPointerDown: begin(i), style: { touchAction: 'none' } }) }
}
