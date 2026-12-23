import { Play, Pause } from 'lucide-react'
import { cn, FOCUS_RING } from './cn'
import { Cover } from './Cover'
import TrackMenu from '@/shell/TrackMenu'

const fmt = (s) => {
  if (!Number.isFinite(s)) return ''
  const m = Math.floor(s / 60)
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}

/**
 * One track in a list. `active` = current track, `playing` = audio is running.
 * On touch screens the whole row plays; on phones the artwork takes the place of the number.
 * `actions` slot renders on the right (like / more menu).
 */
export function TrackRow({ track, index, active = false, playing = false, onPlay, actions, showAlbum = true, showCover = true, className }) {
  const label = active && playing ? `Pause ${track.title}` : `Play ${track.title}`
  const bare = showCover // phones: no number column
  return (
    <div
      className={cn(
        'sf-track-row group relative grid items-center gap-2 rounded-sf-md border border-transparent px-2 py-2 sm:gap-4 sm:px-3 sf-transition hover:bg-sf-surface-3/70',
        showAlbum ? 'grid-cols-[1.75rem_minmax(0,1fr)_auto] sm:grid-cols-[2rem_minmax(0,1fr)_auto] md:grid-cols-[2rem_minmax(0,2fr)_minmax(0,1fr)_auto]' : 'grid-cols-[1.75rem_minmax(0,1fr)_auto] sm:grid-cols-[2rem_minmax(0,1fr)_auto]',
        'phone:gap-1 phone:py-1.5',
        bare && 'phone:!grid-cols-[minmax(0,1fr)_auto]',
        active && 'sf-track-row--active',
        className,
      )}
    >
      <button
        type="button"
        aria-label={label}
        onClick={onPlay}
        className={cn('grid size-7 place-items-center rounded-full text-sf-fg-subtle sm:size-8 cursor-pointer touch:absolute touch:inset-0 touch:!size-full touch:justify-items-start touch:rounded-sf-md touch:pl-2 touch:sm:pl-3', bare && 'phone:[&>span]:invisible', FOCUS_RING)}
      >
        <span className={cn('text-sm tabular-nums touch:w-7 touch:text-center', active ? 'hidden' : 'group-hover:hidden group-focus-within:hidden touch:!inline-block')}>
          {index + 1}
        </span>
        <span className={cn('touch:w-7 touch:[&>svg]:mx-auto', active ? 'block text-sf-accent' : 'hidden group-hover:block group-focus-within:block text-sf-fg touch:!hidden')}>
          {active && playing ? <Pause size={16} fill="currentColor" aria-hidden="true" /> : <Play size={16} fill="currentColor" aria-hidden="true" />}
        </span>
      </button>

      <div className={cn('flex min-w-0 items-center gap-2.5 sm:gap-3 phone:gap-3.5 touch:row-start-1 touch:col-start-2', bare && 'phone:!col-start-1')}>
        {showCover && <Cover src={track.image} framed className="size-10 shrink-0 touch:size-12" />}
        <div className="min-w-0">
          <p className={cn('truncate text-sm phone:text-[15px]', active ? 'font-semibold text-sf-fg touch:text-sf-accent' : 'font-medium text-sf-fg')}>{track.title}</p>
          <p className="truncate text-xs text-sf-fg-muted">
            {track.artistHref ? <a href={track.artistHref} className="hover:text-sf-fg hover:underline">{track.artist}</a> : track.artist}
          </p>
        </div>
      </div>

      {showAlbum && (
        <p className="hidden truncate text-xs text-sf-fg-muted touch:col-start-3 touch:row-start-1 md:block">
          {track.album && track.album.toLowerCase() === track.title.toLowerCase() ? null : track.albumHref ? <a href={track.albumHref} className="hover:text-sf-fg hover:underline">{track.album}</a> : track.album}
        </p>
      )}

      <div className="relative z-[1] flex items-center gap-1 touch:-col-start-2 touch:row-start-1 touch:pointer-events-none touch:gap-0 touch:[&>button]:pointer-events-auto">
        {actions}
        {track.raw && <TrackMenu song={track.raw} />}
        <span className="w-10 text-right text-xs tabular-nums text-sf-fg-subtle phone:hidden">{fmt(track.duration)}</span>
      </div>
    </div>
  )
}
