import { Pause, Play, SkipForward } from 'lucide-react'
import { IconButton, Cover, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer, usePlayerProgress } from '@/context/PlayerContext'
import { toTrack } from './track'

const R = 21
const AROUND = 2 * Math.PI * R

/** Play/pause with the song's progress drawn around it. */
function PlayRing() {
  const { isPlaying, duration, togglePlay } = usePlayer()
  const progress = usePlayerProgress()
  const done = duration ? Math.min(1, (progress || 0) / duration) : 0
  const Icon = isPlaying ? Pause : Play
  return (
    <button type="button" onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'} className={cn('relative grid size-12 shrink-0 cursor-pointer place-items-center rounded-full text-sf-fg', FOCUS_RING)}>
      <svg viewBox="0 0 48 48" fill="none" strokeWidth="2.5" aria-hidden="true" className="absolute inset-0 -rotate-90">
        <circle cx="24" cy="24" r={R} className="stroke-sf-fg/12" />
        {done > 0 && <circle cx="24" cy="24" r={R} strokeLinecap="round" strokeDasharray={AROUND} strokeDashoffset={AROUND * (1 - done)} className="stroke-sf-accent" />}
      </svg>
      <Icon size={19} aria-hidden="true" className={cn('fill-current', !isPlaying && 'translate-x-px')} />
    </button>
  )
}

/** Phones: the top half of the dock (see MobileNav). Everything else is a tap away in the full-screen player. */
export function PhonePlayer() {
  const { currentSong, handleNext, setIsImmersiveOpen } = usePlayer()
  const track = toTrack(currentSong)

  return (
    <div role="region" aria-label="Player" className="flex h-[var(--sf-player-h)] items-center pl-2 pr-1.5">
      <button type="button" onClick={() => setIsImmersiveOpen(true)} aria-label={`Open now playing: ${track.title}`} className={cn('flex h-full min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-sf-lg pr-2 text-left', FOCUS_RING)}>
        <Cover src={track.image} alt="" sizes="48px" className="size-12 shrink-0 !rounded-[14px]" />
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-semibold leading-5 text-sf-fg">{track.title}</span>
          <span className="block truncate text-[13px] leading-[1.125rem] text-sf-fg-muted">{track.artist}</span>
        </span>
      </button>
      <PlayRing />
      <IconButton icon={SkipForward} iconSize={20} label="Next" onClick={handleNext} className="!size-11 !text-sf-fg [&_svg]:fill-current" />
    </div>
  )
}
