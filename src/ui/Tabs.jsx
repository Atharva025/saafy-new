import { useId, useRef } from 'react'
import { cn, FOCUS_RING } from './cn'

/**
 * Pill tabs with arrow-key navigation.
 * tabs: [{ id, label }]; value/onChange are controlled.
 * Pair panels with role="tabpanel" aria-labelledby={`${idPrefix}-${id}`} if you render panels.
 */
export function Tabs({ tabs, value, onChange, label = 'Sections', className }) {
  const prefix = useId()
  const refs = useRef({})

  const onKeyDown = (e) => {
    const i = tabs.findIndex((t) => t.id === value)
    let next = null
    if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length]
    if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length]
    if (e.key === 'Home') next = tabs[0]
    if (e.key === 'End') next = tabs[tabs.length - 1]
    if (next) {
      e.preventDefault()
      onChange(next.id)
      refs.current[next.id]?.focus()
    }
  }

  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className={cn('flex flex-wrap gap-2', className)}>
      {tabs.map((t) => {
        const selected = t.id === value
        return (
          <button
            key={t.id}
            ref={(el) => (refs.current[t.id] = el)}
            id={`${prefix}-${t.id}`}
            role="tab"
            type="button"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={cn(
              'h-8 rounded-full px-4 text-xs font-semibold cursor-pointer sf-transition',
              FOCUS_RING,
              selected
                ? 'bg-sf-fg text-sf-bg shadow-sf-2'
                : 'sf-panel bg-sf-surface-2 text-sf-fg hover:border-sf-border-strong hover:shadow-sf-1',
            )}
          >
            {t.label}
          </button>
        )
      })}
    </div>
  )
}
