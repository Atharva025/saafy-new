import { cn, FOCUS_RING } from './cn'

/**
 * Accessible range slider (native <input type=range>) for progress and volume.
 * Fill is driven by a CSS variable so there are no inline style objects other than that one value.
 */
export function Slider({ value, min = 0, max = 100, step = 1, onChange, label, valueText, className, disabled }) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0
  return (
    <input
      type="range"
      aria-label={label}
      aria-valuetext={valueText}
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange?.(Number(e.target.value))}
      style={{ '--sf-fill': `${pct}%` }}
      className={cn(
        'group h-4 w-full cursor-pointer appearance-none bg-transparent disabled:opacity-50 disabled:cursor-default',
        FOCUS_RING,
        // track
        '[&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-full',
        '[&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--sf-fg)_var(--sf-fill),var(--sf-surface-3)_var(--sf-fill))]',
        'hover:[&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--sf-accent)_var(--sf-fill),var(--sf-surface-3)_var(--sf-fill))]',
        '[&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-sf-surface-3',
        '[&::-moz-range-progress]:h-1 [&::-moz-range-progress]:rounded-full [&::-moz-range-progress]:bg-sf-fg',
        // thumb
        '[&::-webkit-slider-thumb]:-mt-1.5 [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-sf-fg [&::-webkit-slider-thumb]:shadow-sf-1',
        '[&::-webkit-slider-thumb]:opacity-0 hover:[&::-webkit-slider-thumb]:opacity-100 focus-visible:[&::-webkit-slider-thumb]:opacity-100 group-hover:opacity-80',
        '[&::-moz-range-thumb]:size-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-sf-fg',
        // touch screens have no hover, so the handle is always shown there, and bigger for a thumb to grab
        'touch:h-6 touch:[&::-webkit-slider-thumb]:-mt-2 touch:[&::-webkit-slider-thumb]:size-5 touch:[&::-webkit-slider-thumb]:opacity-100 touch:[&::-moz-range-thumb]:size-5',
        className,
      )}
    />
  )
}
