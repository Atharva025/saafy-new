import { useEffect, useRef } from 'react'

// Stack of open overlays (dialogs, drawers, full-screen views), most recent last.
const layers = []

/**
 * Close the overlay on Escape — but only if it is the topmost open layer,
 * so one keypress never closes a dialog and the view underneath together.
 */
export function useEscapeLayer(active, onEscape) {
  const handler = useRef(onEscape)
  handler.current = onEscape

  useEffect(() => {
    if (!active) return undefined
    const id = Symbol('layer')
    layers.push(id)
    const onKey = (e) => {
      if (e.key !== 'Escape' || layers[layers.length - 1] !== id) return
      e.stopPropagation()
      handler.current?.()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      const i = layers.indexOf(id)
      if (i !== -1) layers.splice(i, 1)
    }
  }, [active])
}
