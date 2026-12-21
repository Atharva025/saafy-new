import { Pause, Play } from 'lucide-react'
import { cn, FOCUS_RING } from './cn'
import { Cover } from './Cover'

/** Plain surface container. */
export function Surface({ level = 1, className, children, ...rest }) {
  const bg = { 1: 'bg-sf-surface-2', 2: 'bg-sf-surface-2', 3: 'bg-sf-surface-3' }[level]
  return (
    <div className={cn('sf-panel rounded-sf-lg', bg, className)} {...rest}>
      {children}
    </div>
  )
}

/**
 * Media card for albums / playlists / artists / songs.
 * Whole card is one button (onClick); the play affordance reveals on hover/focus.
 */
export function MediaCard({ image, title, subtitle, round = false, active = false, playing = false, onClick, onPlay, className }) {
  return (
    <div
      className={cn(
        'sf-media-card group relative w-[164px] shrink-0 rounded-sf-lg border p-2.5 sf-transition sm:w-[172px]',
        active
          ? 'border-sf-accent/25 bg-sf-surface-2/90 shadow-sf-1'
          : 'border-transparent hover:-translate-y-0.5 hover:border-sf-border hover:bg-sf-surface-2/80 hover:shadow-sf-2',
        className,
      )}
    >
      <div className={cn('relative overflow-hidden', round ? 'rounded-full' : 'rounded-sf-md', 'ring-1 ring-white/[0.06]')}>
        <Cover src={image} alt="" round={round} sizes="(max-width: 767px) 45vw, 220px" framed className="w-full sf-transition group-hover:scale-[1.03] motion-reduce:group-hover:scale-100" />
        {onPlay && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-0 sf-transition group-hover:opacity-100"
            />
            <button
              type="button"
              aria-label={active && playing ? `Pause ${title}` : `Play ${title}`}
              onClick={(e) => {
                e.stopPropagation()
                onPlay()
              }}
              className={cn(
                'absolute bottom-2 right-2 z-10 grid size-10 place-items-center rounded-full bg-sf-primary text-sf-on-primary shadow-sf-3 cursor-pointer hover:scale-105 hover:shadow-[var(--sf-shadow-glow)]',
                'sf-transition',
                active && playing
                  ? 'translate-y-0 opacity-100'
                  : 'translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100 touch:translate-y-0 touch:opacity-100',
                FOCUS_RING,
              )}
            >
              {active && playing ? (
                <Pause size={15} fill="currentColor" aria-hidden="true" />
              ) : (
                <Play size={16} fill="currentColor" className="translate-x-[0.5px]" aria-hidden="true" />
              )}
            </button>
          </>
        )}
      </div>
      <button
        type="button"
        onClick={onClick}
        className={cn('mt-2.5 block w-full text-left cursor-pointer rounded-sf-sm after:absolute after:inset-0 after:content-[""]', FOCUS_RING)}
      >
        <span className={cn('block truncate text-[13px] font-semibold leading-snug', active ? 'text-sf-accent' : 'text-sf-fg')}>
          {title}
        </span>
        {subtitle && <span className="mt-0.5 block truncate text-xs text-sf-fg-muted">{subtitle}</span>}
      </button>
    </div>
  )
}
