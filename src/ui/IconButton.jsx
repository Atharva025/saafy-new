import { forwardRef } from 'react'
import { cn, FOCUS_RING } from './cn'

const SIZES = { sm: 'size-8', md: 'size-10', lg: 'size-12' }
const ICON = { sm: 16, md: 20, lg: 24 }

/**
 * Icon-only button. `label` is REQUIRED: it becomes the accessible name and tooltip.
 * `active` renders the pressed/toggled state (aria-pressed).
 */
export const IconButton = forwardRef(function IconButton(
  { icon: Icon, label, size = 'md', iconSize, active, solid = false, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={active === undefined ? undefined : active}
      className={cn(
        // a caller-supplied `hidden` (e.g. 'hidden md:inline-flex') must win over the default display
        /(^|\s)hidden(\s|$)/.test(className || '') ? '' : 'inline-flex',
        'sf-icon-btn shrink-0 items-center justify-center rounded-full cursor-pointer sf-transition active:scale-95',
        'disabled:opacity-40 disabled:pointer-events-none',
        FOCUS_RING,
        SIZES[size],
        solid
          ? 'bg-sf-primary text-sf-on-primary shadow-sf-2 hover:scale-105 hover:shadow-sf-3'
          : active
            ? 'text-sf-accent hover:bg-sf-accent-soft'
            : 'text-sf-fg-muted hover:text-sf-fg hover:bg-sf-surface-2',
        className,
      )}
      {...rest}
    >
      <Icon size={iconSize || ICON[size]} aria-hidden="true" />
    </button>
  )
})
