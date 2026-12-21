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
 * `actions` slot renders on the right (like / more menu).
 */
export function TrackRow({ track, index, active = false, playing = false, onPlay, actions, showAlbum = true, showCover = true, className }) {
  const label = active && playing ? `Pause ${track.title}` : `Play ${track.title}`
  return (
    <div
      className={cn(
        'sf-track-row group grid items-center gap-2 rounded-sf-md border border-transparent px-2 py-2 sm:gap-4 sm:px-3 sf-transition hover:bg-sf-surface-3/70',
        showAlbum ? 'grid-cols-[1.75rem_minmax(0,1fr)_auto] sm:grid-cols-[2rem_minmax(0,1fr)_auto] md:grid-cols-[2rem_minmax(0,2fr)_minmax(0,1fr)_auto]' : 'grid-cols-[1.75rem_minmax(0,1fr)_auto] sm:grid-cols-[2rem_minmax(0,1fr)_auto]',
        active && 'sf-track-row--active',
        className,
      )}
    >
      <button
        type="button"
        aria-label={label}
        onClick={onPlay}
        className={cn('grid size-7 place-items-center rounded-full text-sf-fg-subtle sm:size-8 cursor-pointer', FOCUS_RING)}
      >
        <span className={cn('text-sm tabular-nums', active ? 'hidden' : 'group-hover:hidden group-focus-within:hidden')}>
          {index + 1}
        </span>
        <span className={cn(active ? 'block text-sf-accent' : 'hidden group-hover:block group-focus-within:block text-sf-fg')}>
          {active && playing ? <Pause size={16} fill="currentColor" aria-hidden="true" /> : <Play size={16} fill="currentColor" aria-hidden="true" />}
        </span>
      </button>

      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        {showCover && <Cover src={track.image} framed className="size-10 shrink-0" />}
        <div className="min-w-0">
          <p className={cn('truncate text-sm text-sf-fg', active ? 'font-semibold' : 'font-medium')}>{track.title}</p>
          <p className="truncate text-xs text-sf-fg-muted">
            {track.artistHref ? <a href={track.artistHref} className="hover:text-sf-fg hover:underline">{track.artist}</a> : track.artist}
          </p>
        </div>
      </div>

      {showAlbum && (
        <p className="hidden truncate text-xs text-sf-fg-muted md:block">
          {track.album && track.album.toLowerCase() === track.title.toLowerCase() ? null : track.albumHref ? <a href={track.albumHref} className="hover:text-sf-fg hover:underline">{track.album}</a> : track.album}
        </p>
      )}

      <div className="flex items-center gap-1">
        {actions}
        {track.raw && <TrackMenu song={track.raw} />}
        <span className="w-10 text-right text-xs tabular-nums text-sf-fg-subtle max-[400px]:hidden">{fmt(track.duration)}</span>
      </div>
    </div>
  )
}
