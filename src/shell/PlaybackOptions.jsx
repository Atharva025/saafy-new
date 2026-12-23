import { useEffect, useRef, useState } from 'react'
import { Gauge } from 'lucide-react'
import { IconButton, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'

import { SPEEDS, SLEEP_MINUTES, speedLabel } from './playbackPresets'

// The full-screen player is dark in both themes, so these use fixed light-on-dark colours.
const pill = (on) => cn(
  'h-9 touch:h-11 cursor-pointer rounded-full text-[13px] font-semibold tabular-nums transition-colors',
  on ? 'bg-white text-black shadow-sf-2' : 'text-white/70 hover:bg-white/10 hover:text-white',
  FOCUS_RING,
)
const sleepPill = (on) => cn(pill(on), !on && 'border border-white/10 bg-white/[0.05]')
const heading = 'text-[11px] font-semibold uppercase tracking-[0.14em] text-white/50'

/** Speed + sleep timer, as a small popover over the full-screen player's controls. */
export function PlaybackOptions({ className, below = false }) {
  const { playbackRate, setPlaybackRate, sleepTimerTimeLeft, sleepTimerType, setSleepTimer } = usePlayer()
  const [open, setOpen] = useState(false)
  const box = useRef(null)

  useEffect(() => {
    if (!open) return
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc, true)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc, true) }
  }, [open])

  const timed = sleepTimerType === 'time' && sleepTimerTimeLeft != null
  const left = timed ? `${Math.floor(sleepTimerTimeLeft / 60)}:${String(sleepTimerTimeLeft % 60).padStart(2, '0')}` : null
  const active = playbackRate !== 1 || timed || sleepTimerType === 'track-end'

  return (
    <div ref={box} className={cn('relative', className)}>
      <IconButton icon={Gauge} size="sm" label="Speed and sleep timer" active={active} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((v) => !v)} className={active ? '!text-sf-accent' : '!text-[var(--np-muted)] hover:!bg-white/10 hover:!text-[var(--np-fg)]'} />
      {open && (
        <div role="dialog" aria-label="Speed and sleep timer" className={cn('sf-glass-pop absolute right-0 z-20 w-72 max-w-[calc(100vw-2rem)] rounded-sf-xl border border-white/10 bg-[rgba(22,22,26,0.88)] p-4 text-white shadow-sf-3 backdrop-blur-2xl', below ? 'top-full mt-3' : 'bottom-full mb-3')}>
          <p className={heading}>Playback speed</p>
          <div className="mt-2.5 grid grid-cols-5 gap-0.5 rounded-full border border-white/10 bg-white/[0.05] p-1" role="group" aria-label="Playback speed">
            {SPEEDS.map((r) => (
              <button key={r} type="button" aria-pressed={playbackRate === r} onClick={() => setPlaybackRate(r)} className={pill(playbackRate === r)}>{speedLabel(r)}</button>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-4">
            <p className={heading}>Sleep timer</p>
            {(timed || sleepTimerType === 'track-end') && (
              <button type="button" onClick={() => setSleepTimer(null)} className={cn('cursor-pointer rounded-full text-xs font-semibold text-sf-accent hover:underline', FOCUS_RING)}>
                {left ? <span className="tabular-nums">{left} left · </span> : null}Turn off
              </button>
            )}
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2" role="group" aria-label="Sleep timer">
            {SLEEP_MINUTES.map((m) => (
              <button key={m} type="button" aria-pressed={timed && Math.round(sleepTimerTimeLeft / 60) === m} onClick={() => setSleepTimer(m)} className={sleepPill(timed && Math.round(sleepTimerTimeLeft / 60) === m)}>{m} min</button>
            ))}
            <button type="button" aria-pressed={sleepTimerType === 'track-end'} onClick={() => setSleepTimer('ended')} className={cn(sleepPill(sleepTimerType === 'track-end'), 'col-span-2')}>End of song</button>
          </div>
        </div>
      )}
    </div>
  )
}
