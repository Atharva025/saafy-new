import { useId } from 'react'
import { cn, FOCUS_RING } from './cn'

const CONTROL = cn(
  'sf-inset w-full rounded-sf-md border border-sf-border bg-sf-surface-2 px-3 text-sm text-sf-fg placeholder:text-sf-fg-subtle',
  'hover:border-sf-border-strong focus-visible:border-sf-accent focus-visible:ring-2 focus-visible:ring-sf-accent-soft sf-transition disabled:opacity-50',
  FOCUS_RING,
)

/** Labelled input / textarea / select. `as` = 'input' | 'textarea' | 'select'. */
export function Field({ label, hint, hideLabel, as = 'input', className, children, ...rest }) {
  const id = useId()
  const Tag = as
  return (
    <div className={className}>
      <label htmlFor={id} className={cn('block text-xs font-semibold text-sf-fg-muted', hideLabel ? 'sr-only' : 'mb-2')}>{label}</label>
      <Tag id={id} className={cn(CONTROL, as === 'textarea' ? 'min-h-24 py-2' : 'h-10')} aria-describedby={hint ? `${id}-hint` : undefined} {...rest}>
        {children}
      </Tag>
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-sf-fg-subtle">{hint}</p>}
    </div>
  )
}
