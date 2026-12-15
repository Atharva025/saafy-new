import { forwardRef } from 'react'
import { cn, FOCUS_RING } from './cn'

const VARIANTS = {
  primary: 'bg-sf-primary text-sf-on-primary shadow-sf-2 hover:bg-sf-primary-hover hover:shadow-sf-3 hover:-translate-y-px active:translate-y-0 active:shadow-sf-1',
  secondary: 'border border-sf-border-strong bg-sf-surface-2/40 text-sf-fg shadow-sf-1 hover:border-sf-fg-subtle hover:bg-sf-surface-2 hover:shadow-sf-2',
  ghost: 'text-sf-fg-muted hover:bg-sf-surface-2 hover:text-sf-fg',
  danger: 'bg-sf-danger text-sf-on-danger shadow-sf-2 hover:opacity-90 hover:shadow-sf-3',
}

const SIZES = {
  sm: 'h-8 gap-1.5 px-3 text-xs',
  md: 'h-10 gap-2 px-5 text-sm',
  lg: 'h-12 gap-2 px-7 text-sm',
}

/** Text button. Use IconButton for icon-only controls. */
export const Button = forwardRef(function Button(
  { variant = 'secondary', size = 'md', icon: Icon, loading = false, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-full font-semibold select-none cursor-pointer sf-transition active:scale-[0.97] motion-reduce:hover:translate-y-0',
        'disabled:opacity-50 disabled:pointer-events-none',
        FOCUS_RING,
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {Icon && <Icon size={size === 'sm' ? 14 : 18} aria-hidden="true" />}
      {children}
    </button>
  )
})
