import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const DELAY = 350
const GAP = 8

/** True when CSS is hiding part of the text behind "…" (single line or line clamp). */
const isCut = (el) => {
  const s = getComputedStyle(el)
  if (s.textOverflow === 'ellipsis') return el.scrollWidth > el.clientWidth
  return s.webkitLineClamp !== 'none' && el.scrollHeight > el.clientHeight + 1
}

/**
 * One tooltip for the whole app: hovering (or keyboard-focusing) any truncated text shows it in
 * full. Nothing needs to opt in. Screen readers already read the whole text.
 */
export function TruncationTooltip() {
  const [tip, setTip] = useState(null)
  const [pos, setPos] = useState(null)
  const box = useRef(null)

  useEffect(() => {
    let timer
    let current = null

    const hide = () => {
      clearTimeout(timer)
      current = null
      setTip(null)
      setPos(null)
    }
    const show = (el) => {
      if (el === current) return
      hide()
      if (!el) return
      current = el
      timer = setTimeout(() => {
        if (el.isConnected) setTip({ text: el.textContent.trim(), rect: el.getBoundingClientRect() })
      }, DELAY)
    }

    const onMove = (e) => {
      if (e.pointerType === 'touch' || e.buttons) return
      // cards lay a click target over their text, so look through the stack under the pointer,
      // but never into something that is merely behind (e.g. the page under the player)
      const top = e.target
      show(document.elementsFromPoint(e.clientX, e.clientY).find((el) => (top.contains(el) || el.contains(top)) && isCut(el)) || null)
    }
    const onFocus = (e) => {
      if (!e.target.matches?.(':focus-visible')) return
      show([e.target, ...e.target.querySelectorAll('*')].find(isCut) || null)
    }
    const onKey = (e) => e.key === 'Escape' && hide()

    const events = [['pointermove', onMove], ['pointerdown', hide], ['scroll', hide], ['focusin', onFocus], ['focusout', hide], ['keydown', onKey]]
    events.forEach(([name, fn]) => document.addEventListener(name, fn, true))
    document.documentElement.addEventListener('pointerleave', hide)
    return () => {
      clearTimeout(timer)
      events.forEach(([name, fn]) => document.removeEventListener(name, fn, true))
      document.documentElement.removeEventListener('pointerleave', hide)
    }
  }, [])

  // place above the text, or below when there is no room; keep it on screen
  useLayoutEffect(() => {
    if (!tip || !box.current) return
    const { width, height } = box.current.getBoundingClientRect()
    const { left, top, bottom, width: w } = tip.rect
    setPos({
      left: Math.max(GAP, Math.min(left + w / 2 - width / 2, window.innerWidth - width - GAP)),
      top: top - height - GAP >= GAP ? top - height - GAP : bottom + GAP,
    })
  }, [tip])

  if (!tip) return null
  return createPortal(
    <div
      ref={box}
      role="tooltip"
      style={pos || { left: 0, top: 0, visibility: 'hidden' }}
      className="sf-app sf-glass-strong pointer-events-none fixed z-[10000] w-max max-w-[min(20rem,calc(100vw-1rem))] break-words rounded-sf-md px-3 py-2 text-xs font-medium leading-relaxed text-sf-fg animate-[sf-rise_var(--sf-dur-2)_var(--sf-ease)]"
    >
      {tip.text}
    </div>,
    document.body,
  )
}
