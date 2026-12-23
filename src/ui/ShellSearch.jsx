import { forwardRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { cn, FOCUS_RING } from './cn'

/**
 * Top-bar search: styles live on `.sf-search-chrome`; the input stays bare so
 * legacy global input rules cannot recess it.
 */
export const ShellSearch = forwardRef(function ShellSearch({
  value,
  onChange,
  onSubmit,
  onFocus,
  onBlur,
  onClear,
  placeholder = 'Search songs, artists, albums',
  className,
}, ref) {
  const hasValue = Boolean(value?.length)
  const [focused, setFocused] = useState(false)

  return (
    <form
      ref={ref}
      role="search"
      onSubmit={onSubmit}
      data-focused={focused || undefined}
      className={cn('sf-search-shell relative min-w-0 flex-1 lg:max-w-[38rem]', className)}
    >
      <label className="sf-search-chrome flex w-full cursor-text items-center gap-2.5 px-3.5 py-0">
        <Search
          size={17}
          strokeWidth={2.25}
          aria-hidden="true"
          className="sf-search-icon shrink-0"
        />

        <input
          type="search"
          value={value}
          onChange={onChange}
          onFocus={(e) => {
            setFocused(true)
            onFocus?.(e)
          }}
          onBlur={(e) => {
            setFocused(false)
            onBlur?.(e)
          }}
          placeholder={placeholder}
          aria-label="Search"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          className={cn(
            'sf-search-input min-h-0 min-w-0 flex-1 text-ellipsis border-0 bg-transparent py-2 text-[15px] font-medium leading-normal text-sf-fg',
            'placeholder:font-normal placeholder:text-sf-fg-muted',
            '[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none',
          )}
        />

        <span className="sf-search-trail flex shrink-0 items-center gap-1">
          {hasValue ? (
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear search"
              className={cn(
                'sf-search-clear grid size-8 touch:size-10 touch:-mr-2 place-items-center rounded-full text-sf-fg-muted sf-transition',
                'hover:bg-[color-mix(in_srgb,var(--sf-fg)_10%,transparent)] hover:text-sf-fg',
                FOCUS_RING,
              )}
            >
              <X size={15} strokeWidth={2.25} aria-hidden="true" />
            </button>
          ) : (
            <kbd aria-hidden="true" className="sf-search-kbd hidden sm:inline touch:!hidden">
              /
            </kbd>
          )}
        </span>
      </label>
    </form>
  )
})