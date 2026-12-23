import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from './cn'
import { IconButton } from './IconButton'
import { useEscapeLayer } from './useEscapeLayer'
import { useIsPhone, useSwipeDown } from './touch'

const FOCUSABLE = 'a[href],button:not([disabled]):not([tabindex="-1"]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

/**
 * Accessible dialog: portal, scroll-lock, Esc to close, focus trap, focus restore.
 * On phones it is a sheet that rises from the bottom and can be pulled down to close.
 * Use for confirmations and forms. Full-screen player views should NOT use this.
 */
const SIZES = { md: 'max-w-md', lg: 'max-w-2xl', xl: 'max-w-4xl', full: '!h-[100dvh] !max-h-none !rounded-none !border-0 max-w-none' }

/**
 * `size` widens the panel; `bare` drops the built-in header/padding (title stays as the
 * accessible name) so callers can lay out the whole panel themselves.
 */
export function Modal({ open, onClose, title, children, footer, className, size = 'md', bare = false }) {
  const panel = useRef(null)
  const titleId = useId()
  useEscapeLayer(open, onClose)
  const sheet = useIsPhone() && size !== 'full'
  const { style: grabStyle, ...grab } = useSwipeDown(onClose, panel)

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
    <div className={cn('sf-dialog-root fixed inset-0 z-[2050] grid', sheet ? 'items-end' : 'place-items-center', size === 'full' || sheet ? 'p-0' : 'p-4')}>
      <div className="sf-dialog-scrim absolute inset-0 bg-sf-overlay" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'sf-dialog sf-elevated relative flex bg-[var(--sf-surface-1)] max-h-[90dvh] w-full flex-col overflow-hidden rounded-sf-xl shadow-sf-3',
          sheet
            ? 'sf-sheet !max-h-[92dvh] !max-w-none !rounded-b-none !border-x-0 !border-b-0 pb-[env(safe-area-inset-bottom)] animate-[sf-sheet-in_280ms_var(--sf-ease)]'
            : 'animate-[sf-rise_var(--sf-dur-3)_var(--sf-ease)]',
          SIZES[size],
          bare && 'sf-dialog--bare',
          className,
        )}
      >
        {sheet && (
          <div {...grab} style={grabStyle} aria-hidden="true" className={cn('grid h-6 w-full shrink-0 place-items-center', bare && 'absolute inset-x-0 top-0 z-10')}>
            <span className="h-1 w-9 rounded-full bg-sf-fg/25" />
          </div>
        )}
        {bare ? (
          <>
            <h2 id={titleId} className="sr-only">{title}</h2>
            {children}
            {/* after children so initial focus lands on the first field, not on Close */}
            <IconButton icon={X} label="Close dialog" size="sm" onClick={onClose} className={cn('absolute right-3 top-3 z-10 border border-sf-border bg-sf-surface-2/90', size === 'full' && '!top-[max(0.75rem,env(safe-area-inset-top))] !border-white/10 !bg-white/10 !text-white')} />
          </>
        ) : (
          <>
            <header {...(sheet ? grab : {})} style={sheet ? grabStyle : undefined} className={cn('sf-dialog-header flex items-center justify-between gap-4', sheet ? 'px-5 pb-2' : 'px-6 py-4')}>
              <h2 id={titleId} className="text-lg font-bold tracking-tight text-sf-fg">{title}</h2>
              <IconButton icon={X} label="Close dialog" size="sm" onClick={onClose} className="border border-sf-border bg-sf-surface-2/60" />
            </header>
            <div className="sf-dialog-body sf-scroll overflow-y-auto overscroll-contain px-5 py-5 text-sm text-sf-fg-muted md:px-6">{children}</div>
            {footer && <footer className="sf-dialog-footer flex justify-end gap-2 px-5 py-4 md:px-6 phone:[&>.sf-btn]:min-h-12 phone:[&>.sf-btn]:flex-1">{footer}</footer>}
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}
