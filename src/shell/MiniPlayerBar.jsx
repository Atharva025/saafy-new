import { Heart, ListMusic, Maximize2, Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { IconButton, Cover, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer, usePlayerProgress } from '@/context/PlayerContext'
import { toTrack } from './track'

/** The one-line player, for pages that need the height. Seeking stays in the full-screen view. */
export function MiniPlayerBar() {
  const { currentSong, isPlaying, duration, likedSongIds, togglePlay, handleNext, handlePrevious, toggleLikeSong, toggleQueue, isQueueOpen, setIsImmersiveOpen } = usePlayer()
  const progress = usePlayerProgress()
  const track = toTrack(currentSong)
  const liked = !!(likedSongIds?.has ? likedSongIds.has(track.id) : likedSongIds?.includes?.(track.id))
  const pct = duration ? Math.min(100, ((progress || 0) / duration) * 100) : 0

  return (
    <div className={cn('sf-player-chrome sf-glass-strong relative flex h-[var(--sf-player-h)] items-center gap-2 overflow-hidden rounded-full !border-sf-border-strong pl-2 pr-3', isPlaying && 'sf-glass-glow')}>
      <button type="button" onClick={() => setIsImmersiveOpen(true)} aria-label={`Open now playing: ${track.title}`} className={cn('flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-full text-left', FOCUS_RING)}>
        <Cover src={track.image} alt="" sizes="40px" className="size-10 shrink-0 !rounded-full" />
        <span className="min-w-0 truncate text-sm">
          <span className="font-semibold text-sf-fg">{track.title}</span>
          <span className="ml-2 text-xs text-sf-fg-muted">{track.artist}</span>
        </span>
      </button>
      <IconButton icon={Heart} size="sm" label={liked ? 'Remove from liked songs' : 'Add to liked songs'} active={liked} onClick={() => toggleLikeSong?.(currentSong)} className={cn('max-sm:hidden', liked && '[&_svg]:fill-current')} />
      <IconButton icon={SkipBack} size="sm" label="Previous" onClick={handlePrevious} className="max-sm:hidden [&_svg]:fill-current" />
      <IconButton icon={isPlaying ? Pause : Play} size="sm" solid label={isPlaying ? 'Pause' : 'Play'} onClick={togglePlay} className="!size-9 [&_svg]:fill-current" />
      <IconButton icon={SkipForward} size="sm" label="Next" onClick={handleNext} className="[&_svg]:fill-current" />
      <IconButton icon={ListMusic} size="sm" label="Queue" active={!!isQueueOpen} onClick={toggleQueue} />
      <IconButton icon={Maximize2} size="sm" label="Open full-screen player" onClick={() => setIsImmersiveOpen(true)} className="max-sm:hidden" />
      <div aria-hidden="true" className="absolute inset-x-6 bottom-0 h-[2px] bg-sf-surface-2">
        <div className="h-full sf-accent-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
