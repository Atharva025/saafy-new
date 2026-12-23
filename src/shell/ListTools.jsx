import { Search, X } from 'lucide-react'
import { cn, FOCUS_RING } from '@/ui'

/** Filter box + sort menu that sit above a long list. */
export function ListTools({ query, onQuery, sort, onSort, sorts, placeholder = 'Filter this list', shown, total, className }) {
  return (
    <div className={cn('mb-3 flex flex-wrap items-center gap-2', className)}>
      <label className="sf-listtool relative flex min-w-0 flex-1 basis-36 items-center sm:basis-56">
        <span className="sr-only">{placeholder}</span>
        <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3.5 text-sf-fg-subtle" />
        <input
          type="text"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          className={cn('h-10 touch:h-11 w-full rounded-full border border-sf-border bg-sf-surface-2 pl-9 pr-9 text-sm text-sf-fg placeholder:text-sf-fg-subtle', FOCUS_RING)}
        />
        {query && (
          <button
            type="button"
            onClick={() => onQuery('')}
            aria-label="Clear filter"
            className={cn('absolute right-2 grid size-6 touch:size-9 place-items-center rounded-full text-sf-fg-muted hover:bg-sf-surface-3 hover:text-sf-fg', FOCUS_RING)}
          >
            <X size={13} aria-hidden="true" />
          </button>
        )}
      </label>
      <label className="flex items-center gap-2 text-xs font-semibold text-sf-fg-muted">
        <span className="hidden sm:inline">Sort</span>
        <select
          value={sort}
          onChange={(e) => onSort(e.target.value)}
          aria-label="Sort by"
          className={cn('h-10 touch:h-11 max-w-[11.5rem] rounded-full border border-sf-border bg-sf-surface-2 px-3.5 text-sm font-medium text-sf-fg sm:max-w-none', FOCUS_RING)}
        >
          {sorts.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </label>
      {total > 0 && (
        <span className="ml-auto text-xs phone:hidden tabular-nums text-sf-fg-subtle" aria-live="polite">
          {shown === total ? `${total} ${total === 1 ? 'song' : 'songs'}` : `${shown} of ${total}`}
        </span>
      )}
    </div>
  )
}
