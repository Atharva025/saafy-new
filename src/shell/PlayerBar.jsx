import { Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1, Heart, ListMusic, Maximize2, Volume2, Volume1, VolumeX, Scissors, Sparkles } from 'lucide-react'
import { IconButton, Cover, Slider, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer, usePlayerProgress } from '@/context/PlayerContext'
import { AddToPlaylistMenu } from './AddToPlaylistMenu'
import { useLocation } from 'react-router-dom'
import { MiniPlayerBar } from './MiniPlayerBar'
import { toTrack } from './track'
import { openClip } from './clip'
import { askAbout, canAsk } from './assistantStore'

const fmt = (s) => {
  if (!Number.isFinite(s) || s < 0) return '0:00'
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}

/** Tiny animated equalizer shown while audio plays. */
function Eq({ playing }) {
  return (
    <span aria-hidden="true" className="flex h-3 items-end gap-[2px]">
      {[0, 0.2, 0.4].map((d) => (
        <span
          key={d}
          className={cn('h-full w-0.5 origin-bottom rounded-full bg-sf-accent', playing ? 'animate-[sf-eq_0.9s_ease-in-out_infinite] motion-reduce:animate-none' : 'scale-y-[0.35]')}
          style={{ animationDelay: `${d}s` }}
        />
      ))}
    </span>
  )
}

/** Add to playlist, clip, ask. Sits beside the title on tablets and with the extras on wide screens. */
function SongActions({ song, className }) {
  return (
    <div className={cn('items-center gap-0.5', className)}>
      <AddToPlaylistMenu song={song} className="inline-flex" />
      <IconButton icon={Scissors} label="Make a clip" size="sm" onClick={() => openClip(song)} />
      {canAsk(song) && <IconButton icon={Sparkles} label="Ask about this song" size="sm" onClick={() => askAbout(song)} />}
    </div>
  )
}

/**
 * Floating glass player: centered within the main workspace on desktop,
 * raised above the bottom edge (and above the mobile tab bar).
 */
export function PlayerBar() {
  const {
    currentSong, isPlaying, duration, volume, shuffleMode, repeatMode, likedSongIds,
    togglePlay, handleNext, handlePrevious, seekTo, setVolume, toggleShuffle, toggleRepeat, toggleLikeSong,
    toggleQueue, isQueueOpen, setIsImmersiveOpen, isImmersiveOpen,
  } = usePlayer()
  const progress = usePlayerProgress()
  const compact = useLocation().pathname === '/assistant'

  const track = currentSong ? toTrack(currentSong) : null
  const liked = !!(track && likedSongIds && (likedSongIds.has ? likedSongIds.has(track.id) : likedSongIds.includes?.(track.id)))
  const RepeatIcon = repeatMode === 'one' ? Repeat1 : Repeat
  const repeatOn = repeatMode && repeatMode !== 'none' && repeatMode !== 'off'
  const volPct = Math.round((volume ?? 1) * 100)
  const VolIcon = volPct === 0 ? VolumeX : volPct < 50 ? Volume1 : Volume2
  const pct = duration ? Math.min(100, ((progress || 0) / duration) * 100) : 0

  if (!track || isImmersiveOpen) return null

  if (compact) {
    return (
      <div role="region" aria-label="Player" className="fixed bottom-[calc(var(--sf-mobile-nav-h,0px)+var(--sf-player-gap))] left-1/2 z-30 w-[min(48rem,calc(100vw-1.5rem))] -translate-x-1/2 md:left-[calc(50%+var(--sf-sidebar-w)/2)] md:w-[min(48rem,calc(100vw-var(--sf-sidebar-w)-4rem))]">
        <MiniPlayerBar />
      </div>
    )
  }

  return (
    <div
      role="region"
      aria-label="Player"
      className="fixed bottom-[calc(var(--sf-mobile-nav-h,0px)+var(--sf-player-gap))] left-1/2 z-30 w-[min(68rem,calc(100vw-1.5rem))] -translate-x-1/2 md:left-[calc(50%+var(--sf-sidebar-w)/2)] md:w-[min(68rem,calc(100vw-var(--sf-sidebar-w)-2.5rem))]"
    >
      <div
        className={cn(
          'sf-player-chrome sf-glass-strong relative grid h-[var(--sf-player-h)] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 overflow-hidden rounded-sf-xl !border-sf-border-strong pl-3 pr-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-5 lg:pl-3.5 lg:pr-4',
          isPlaying && 'sf-glass-glow',
        )}
      >
        {/* the cover's own colour, faint, behind the left side */}
        {track.image && (
          <div aria-hidden="true" className="sf-wash pointer-events-none absolute inset-y-0 left-0 w-2/5 overflow-hidden opacity-25 [mask-image:linear-gradient(to_right,black,transparent)]">
            <div className="absolute inset-0 scale-150 bg-cover bg-center blur-2xl saturate-150" style={{ backgroundImage: `url("${track.image}")` }} />
          </div>
        )}

        {/* mobile: hairline progress along the bottom edge */}
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-sf-surface-2 lg:hidden">
          <div className="h-full sf-accent-fill" style={{ width: `${pct}%` }} />
        </div>

        {/* Now playing — tapping the art opens the full-screen view */}
        <div className="relative flex min-w-0 items-center gap-3 lg:gap-3.5">
          <button
            type="button"
            onClick={() => track && setIsImmersiveOpen(true)}
            disabled={!track}
            aria-label={track ? `Open now playing: ${track.title}` : 'Nothing playing'}
            className={cn('group relative shrink-0 cursor-pointer rounded-sf-md disabled:cursor-default', FOCUS_RING)}
          >
            <Cover src={track?.image} framed className="size-11 !rounded-sf-md ring-1 ring-white/[0.1] shadow-sf-2 lg:size-13" />
            {track && (
              <span className="absolute inset-0 grid place-items-center rounded-sf-md bg-black/50 opacity-0 backdrop-blur-[2px] sf-transition group-hover:opacity-100">
                <Maximize2 size={14} className="text-white" aria-hidden="true" />
              </span>
            )}
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              {isPlaying && <Eq playing />}
              <p className="truncate text-sm font-semibold tracking-tight text-sf-fg lg:text-[14.5px]">{track ? track.title : 'Nothing playing'}</p>
            </div>
            <p className="mt-0.5 truncate text-xs text-sf-fg-muted lg:text-[12.5px]">
              {track ? (track.artistHref ? <a href={track.artistHref} className="-my-1.5 inline-block max-w-full truncate py-1.5 align-top hover:text-sf-fg hover:underline">{track.artist}</a> : track.artist) : 'Pick something to play'}
            </p>
          </div>
          {track && currentSong && (
            <div className="flex shrink-0 items-center gap-0.5 max-[480px]:hidden">
              <SongActions song={currentSong} className="hidden sm:max-lg:flex" />
              <IconButton
                icon={Heart}
                label={liked ? 'Remove from liked songs' : 'Add to liked songs'}
                active={liked}
                size="sm"
                onClick={() => toggleLikeSong?.(currentSong)}
                className={cn('!size-8', liked && '[&_svg]:fill-current')}
              />
            </div>
          )}
        </div>

        {/* Transport + seek */}
        <div className="sf-player-transport relative flex flex-col items-center justify-center gap-1">
          <div className="flex items-center gap-1 lg:gap-2">
            <div className="relative hidden lg:inline-flex">
              <IconButton icon={Shuffle} label="Shuffle" active={!!shuffleMode} size="sm" onClick={toggleShuffle} className="!size-7" />
              {shuffleMode && <span aria-hidden="true" className="absolute -bottom-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-sf-accent" />}
            </div>
            <IconButton icon={SkipBack} label="Previous" size="sm" onClick={handlePrevious} disabled={!track} className="hidden !size-8 sm:inline-flex [&_svg]:fill-current" />
            <IconButton
              icon={isPlaying ? Pause : Play}
              label={isPlaying ? 'Pause' : 'Play'}
              solid
              size="sm"
              onClick={togglePlay}
              disabled={!track}
              className="!size-9 lg:mx-1 [&_svg]:fill-current"
            />
            <IconButton icon={SkipForward} label="Next" size="sm" onClick={handleNext} disabled={!track} className="!size-8 [&_svg]:fill-current" />
            {/* below lg the Extras column is hidden, so the queue gets its own button here */}
            <IconButton icon={ListMusic} label="Queue" active={!!isQueueOpen} size="sm" onClick={toggleQueue} className="hidden !size-8 min-[420px]:inline-flex lg:!hidden" />
            <div className="relative hidden lg:inline-flex">
              <IconButton icon={RepeatIcon} label="Repeat" active={repeatOn} size="sm" onClick={toggleRepeat} className="!size-7" />
              {repeatOn && <span aria-hidden="true" className="absolute -bottom-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-sf-accent" />}
            </div>
          </div>
          <div className="hidden w-full items-center gap-2.5 lg:flex">
            <span className="w-9 text-right text-[11px] font-medium tabular-nums text-sf-fg-subtle">{fmt(progress)}</span>
            <Slider
              value={Math.min(progress || 0, duration || 0)}
              max={duration || 1}
              step={1}
              onChange={seekTo}
              label="Seek"
              valueText={`${fmt(progress)} of ${fmt(duration)}`}
              disabled={!track}
              className="[&::-webkit-slider-thumb]:!opacity-100"
            />
            <span className="w-9 text-[11px] font-medium tabular-nums text-sf-fg-subtle">{fmt(duration)}</span>
          </div>
        </div>

        {/* Extras */}
        <div className="relative hidden items-center justify-end gap-0.5 lg:flex">
          <SongActions song={currentSong} className="hidden xl:flex" />
          <IconButton icon={ListMusic} label="Queue" active={!!isQueueOpen} size="sm" onClick={toggleQueue} className="!size-8" />
          <div className="flex items-center gap-1 pr-1">
            <button
              type="button"
              onClick={() => setVolume(volume === 0 ? 0.7 : 0)}
              aria-label={volume === 0 ? 'Unmute' : 'Mute'}
              className={cn('grid size-8 shrink-0 place-items-center rounded-full text-sf-fg-muted cursor-pointer sf-transition hover:bg-sf-surface-2 hover:text-sf-fg', FOCUS_RING)}
            >
              <VolIcon size={15} aria-hidden="true" />
            </button>
            <Slider
              value={volPct}
              onChange={(v) => setVolume(v / 100)}
              label="Volume"
              valueText={`${volPct} percent`}
              className="sf-player-volume !hidden !w-[4.5rem] lg:!block"
            />
          </div>
          <IconButton
            icon={Maximize2}
            label="Open full-screen player"
            size="sm"
            onClick={() => setIsImmersiveOpen(true)}
            disabled={!track}
            className="!size-8"
          />
        </div>
      </div>
    </div>
  )
}
