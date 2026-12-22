import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from './cn'
import { IconButton } from './IconButton'
import { useEscapeLayer } from './useEscapeLayer'

const FOCUSABLE = 'a[href],button:not([disabled]):not([tabindex="-1"]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

/**
 * Accessible dialog: portal, scroll-lock, Esc to close, focus trap, focus restore.
 * Use for confirmations and forms. Full-screen player views should NOT use this.
 */
const SIZES = { md: 'max-w-md', lg: 'max-w-2xl', xl: 'max-w-4xl' }

/**
 * `size` widens the panel; `bare` drops the built-in header/padding (title stays as the
 * accessible name) so callers can lay out the whole panel themselves.
 */
export function Modal({ open, onClose, title, children, footer, className, size = 'md', bare = false }) {
  const panel = useRef(null)
  const titleId = useId()
  useEscapeLayer(open, onClose)

  useEffect(() => {
    if (!open) return undefined
    const previouslyFocused = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const first = panel.current?.querySelector('[data-autofocus]') || panel.current?.querySelector(FOCUSABLE)
    first?.focus()

    const onKey = (e) => {
      if (e.key !== 'Tab' || !panel.current) return
      const items = [...panel.current.querySelectorAll(FOCUSABLE)]
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      previouslyFocused?.focus?.()
    }
  }, [open])

  if (!open) return null
  return createPortal(
    <div className="sf-dialog-root fixed inset-0 z-[1100] grid place-items-center p-4">
      <div className="sf-dialog-scrim absolute inset-0 bg-sf-overlay" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'sf-dialog sf-elevated relative flex bg-[var(--sf-surface-1)] max-h-[90dvh] w-full flex-col overflow-hidden rounded-sf-xl shadow-sf-3 animate-[sf-rise_var(--sf-dur-3)_var(--sf-ease)]',
          SIZES[size],
          bare && 'sf-dialog--bare',
          className,
        )}
      >
        {bare ? (
          <>
            <h2 id={titleId} className="sr-only">{title}</h2>
            {children}
            {/* after children so initial focus lands on the first field, not on Close */}
            <IconButton icon={X} label="Close dialog" size="sm" onClick={onClose} className="absolute right-3 top-3 z-10 border border-sf-border bg-sf-surface-2/90" />
          </>
        ) : (
          <>
            <header className="sf-dialog-header flex items-center justify-between gap-4 px-6 py-4">
              <h2 id={titleId} className="text-lg font-bold tracking-tight text-sf-fg">{title}</h2>
              <IconButton icon={X} label="Close dialog" size="sm" onClick={onClose} className="border border-sf-border bg-sf-surface-2/60" />
            </header>
            <div className="sf-dialog-body sf-scroll overflow-y-auto px-6 py-5 text-sm text-sf-fg-muted">{children}</div>
            {footer && <footer className="sf-dialog-footer flex justify-end gap-2 px-6 py-4">{footer}</footer>}
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}
