import { cn, FOCUS_RING } from './cn'

/** On/off toggle (role="switch"). Pair with a visible label via `label` + optional `description`. */
export function Switch({ checked, onChange, label, description, disabled, className }) {
  return (
    <label className={cn('flex cursor-pointer items-center justify-between gap-4 rounded-sf-md px-1 py-2', disabled && 'cursor-default opacity-50', className)}>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-sf-fg">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-sf-fg-muted">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={!!checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={cn(
          'relative h-6 w-11 touch:h-7 touch:w-12 shrink-0 rounded-full sf-transition cursor-pointer disabled:cursor-default',
          FOCUS_RING,
          checked ? 'bg-sf-accent' : 'bg-sf-surface-3',
        )}
      >
        <span
          aria-hidden="true"
          className={cn('absolute left-0.5 top-0.5 size-5 touch:size-6 rounded-full bg-white shadow-sf-1 sf-transition', checked && 'translate-x-5')}
        />
      </button>
    </label>
  )
}
