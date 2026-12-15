import { forwardRef } from 'react'
import { Search, X } from 'lucide-react'
import { cn, FOCUS_RING } from './cn'

/**
 * Top-bar search: chrome on a wrapper; input stays borderless so legacy global
 * `input { inset box-shadow }` rules cannot recess it.
 */
export const ShellSearch = forwardRef(function ShellSearch({
  value,
  onChange,
  onSubmit,
  onFocus,
  onClear,
  placeholder = 'Search songs, artists, albums',
  className,
}, ref) {
  const hasValue = Boolean(value?.length)

  return (
    <form
      ref={ref}
      role="search"
      onSubmit={onSubmit}
      className={cn('sf-search-shell relative min-w-0 flex-1 md:max-w-xl lg:max-w-2xl', className)}
    >
      <div className="sf-search-chrome flex w-full items-center gap-2 pl-2 pr-2.5">
        <span aria-hidden="true" className="sf-search-icon-well shrink-0">
          <Search size={16} strokeWidth={2.35} />
        </span>

        <input
          type="search"
          value={value}
          onChange={onChange}
          onFocus={onFocus}
          placeholder={placeholder}
          aria-label="Search"
          autoComplete="off"
          spellCheck={false}
          className={cn(
            'sf-search-input min-h-0 min-w-0 flex-1 bg-transparent py-0 text-[15px] font-medium leading-none text-sf-fg',
            'placeholder:font-normal placeholder:text-sf-fg-muted',
            hasValue ? 'pr-1' : 'pr-0',
            '[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none',
          )}
        />

        {hasValue ? (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear search"
            className={cn(
              'grid size-8 shrink-0 place-items-center rounded-full text-sf-fg-muted sf-transition',
              'hover:bg-[color-mix(in_srgb,var(--sf-fg)_10%,transparent)] hover:text-sf-fg',
              FOCUS_RING,
            )}
          >
            <X size={15} strokeWidth={2.25} aria-hidden="true" />
          </button>
        ) : (
          <kbd aria-hidden="true" className="sf-search-kbd hidden shrink-0 sm:inline">
            /
          </kbd>
        )}
      </div>
    </form>
  )
})