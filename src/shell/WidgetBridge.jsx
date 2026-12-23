import { useCallback, useEffect, useRef } from 'react'
import { usePlayerCore as usePlayer, usePlayerProgress } from '@/context/PlayerContext'
import { useTheme } from '@/context/ThemeContext'
import { onWidgetControl, sendWidgetState, setWidgetReady, useWidgetWanted } from '@/lib/desktop'
import { toTrack } from './track'

/** Windows app only: keeps the mini player window (src/widget) in step with the player, and does what its buttons ask. */
export function WidgetBridge({ user }) {
  const player = usePlayer()
  const progress = usePlayerProgress() || 0
  const { isDark } = useTheme()
  const wanted = useWidgetWanted()
  const { currentSong, isPlaying, duration, likedSongIds, shuffleMode, repeatMode } = player
  const track = currentSong ? toTrack(currentSong) : null
  const id = track ? String(track.id) : ''

  const state = track && {
    id, title: track.title, artist: track.artist, image: track.image,
    playing: !!isPlaying, position: progress, duration: duration || track.duration,
    canLike: !!user, liked: !!likedSongIds?.has?.(id), light: !isDark,
    shuffle: !!shuffleMode, repeat: repeatMode || 'none',
  }
  const latest = useRef(null)
  latest.current = { player, state }

  // `moving` is false while a song is still loading: it counts as playing, but its time stands still
  const reported = useRef(null)
  const report = useCallback(() => {
    const { state: now } = latest.current
    if (!now) return
    const moving = now.playing && reported.current?.id === now.id && now.position > reported.current.position
    reported.current = { id: now.id, position: now.position }
    sendWidgetState({ ...now, moving })
  }, [])

  // changes go out at once, and so does a jump; otherwise once a second while playing
  useEffect(report, [report, id, isPlaying, state?.duration, state?.liked, state?.canLike, state?.light, shuffleMode, repeatMode])
  useEffect(() => { if (Math.abs(progress - (reported.current?.position ?? 0)) > (isPlaying ? 2.5 : 0)) report() }, [progress, isPlaying, report])
  useEffect(() => {
    if (!isPlaying || !wanted) return undefined
    const timer = setInterval(report, 1000)
    return () => clearInterval(timer)
  }, [isPlaying, wanted, report])

  useEffect(() => { setWidgetReady(wanted && !!id) }, [wanted, id])

  useEffect(() => {
    let off = () => {}
    let alive = true
    onWidgetControl(({ action, value }) => {
      const { player: p } = latest.current
      if (action === 'hello') report()
      else if (action === 'toggle') p.togglePlay()
      else if (action === 'next') p.handleNext()
      else if (action === 'previous') p.handlePrevious()
      else if (action === 'shuffle') p.toggleShuffle()
      else if (action === 'repeat') p.toggleRepeat()
      else if (action === 'like') p.toggleLikeSong(p.currentSong)
      else if (action === 'seek') p.seekTo(value)
    }).then((unlisten) => { if (alive) off = unlisten; else unlisten() })
    return () => { alive = false; off() }
  }, [report])

  return null
}
