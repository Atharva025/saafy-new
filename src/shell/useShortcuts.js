import { useEffect, useRef } from 'react'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'

/** One list drives both the handler docs and the help sheet. */
export const SHORTCUTS = [
  { group: 'Playback', keys: ['Space'], alt: ['K'], label: 'Play / pause' },
  { group: 'Playback', keys: ['←'], alt: ['→'], label: 'Seek back / forward 5 seconds', join: ' / ' },
  { group: 'Playback', keys: ['Shift', '←'], alt: ['Shift', '→'], label: 'Seek 15 seconds', join: ' / ' },
  { group: 'Playback', keys: ['0'], alt: ['9'], label: 'Jump to 0% … 90% of the song', join: ' … ' },
  { group: 'Playback', keys: ['N'], alt: ['P'], label: 'Next / previous song', join: ' / ' },
  { group: 'Playback', keys: ['S'], alt: ['R'], label: 'Toggle shuffle / repeat', join: ' / ' },
  { group: 'Volume', keys: ['Shift', '↑'], alt: ['Shift', '↓'], label: 'Volume up / down', join: ' / ' },
  { group: 'Volume', keys: ['M'], label: 'Mute / unmute' },
  { group: 'Song', keys: ['L'], label: 'Like the current song' },
  { group: 'Song', keys: ['Q'], label: 'Show or hide the queue' },
  { group: 'Song', keys: ['F'], label: 'Full-screen player' },
  { group: 'Assistant', keys: ['V'], label: 'Talk to the assistant (hold, or tap)' },
  { group: 'Go anywhere', keys: ['Ctrl', 'K'], label: 'Command palette' },
  { group: 'Go anywhere', keys: ['/'], label: 'Focus search' },
  { group: 'Go anywhere', keys: ['?'], label: 'This list' },
]

const typing = (el) => {
  if (!el || el === document.body) return false
  const tag = el.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable) return true
  const role = el.getAttribute?.('role')
  return role === 'slider' || role === 'combobox' || role === 'textbox' || role === 'tab' || role === 'menuitem' || role === 'option'
}

/**
 * Playback shortcuts for the whole shell. Ignored while typing, while a dialog is
 * open, or when a modifier key is held (those belong to the browser and the palette).
 */
export function useShortcuts({ onHelp }) {
  const player = usePlayer()
  const ref = useRef(player)
  ref.current = player
  const helpRef = useRef(onHelp)
  helpRef.current = onHelp
  const lastVolume = useRef(0.7)

  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      if (typing(e.target)) return
      // the queue drawer is a dialog too, but playback keys (including Q to close it) should still work
      if (document.querySelector('[role="dialog"][aria-modal="true"]:not(.sf-queue-drawer)')) return

      const p = ref.current
      const audio = p.audioRef?.current
      const key = e.key
      const onControl = e.target?.tagName === 'BUTTON' || e.target?.tagName === 'A'
      const has = !!p.currentSong
      let handled = true

      if (key === '?') helpRef.current?.()
      else if ((key === ' ' && !onControl) || key === 'k' || key === 'K') { if (has) p.togglePlay() }
      else if (key === 'ArrowRight' || key === 'ArrowLeft') {
        if (!audio || !has) return
        const step = (e.shiftKey ? 15 : 5) * (key === 'ArrowRight' ? 1 : -1)
        const max = Number.isFinite(audio.duration) ? audio.duration : Infinity
        p.seekTo(Math.max(0, Math.min(max, (audio.currentTime || 0) + step)))
      } else if (key === 'ArrowUp' || key === 'ArrowDown') {
        if (!e.shiftKey) return
        const v = Math.max(0, Math.min(1, (p.volume ?? 1) + (key === 'ArrowUp' ? 0.05 : -0.05)))
        p.setVolume(Math.round(v * 100) / 100)
      } else if (/^[0-9]$/.test(key)) {
        if (!audio || !has || !Number.isFinite(audio.duration)) return
        p.seekTo((Number(key) / 10) * audio.duration)
      } else if (key === 'n' || key === 'N') { if (has) p.handleNext() }
      else if (key === 'p' || key === 'P') { if (has) p.handlePrevious() }
      else if (key === 's' || key === 'S') p.toggleShuffle()
      else if (key === 'r' || key === 'R') p.toggleRepeat()
      else if (key === 'm' || key === 'M') {
        if ((p.volume ?? 1) > 0) { lastVolume.current = p.volume; p.setVolume(0) } else p.setVolume(lastVolume.current || 0.7)
      } else if (key === 'l' || key === 'L') { if (has) p.toggleLikeSong?.(p.currentSong) }
      else if (key === 'q' || key === 'Q') p.toggleQueue()
      else if (key === 'f' || key === 'F') { if (has) p.setIsImmersiveOpen(!p.isImmersiveOpen) }
      else handled = false

      if (handled) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
