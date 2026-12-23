import { useCallback } from 'react'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'

/** Play / shuffle-play a list of songs through the existing player. */
export function usePlaySet(songs) {
  const { playSong } = usePlayer()
  const playAll = useCallback(() => songs.length && playSong(songs[0], songs), [songs, playSong])
  const shuffleAll = useCallback(() => {
    if (!songs.length) return
    const shuffled = [...songs].sort(() => Math.random() - 0.5)
    playSong(shuffled[0], shuffled)
  }, [songs, playSong])
  return { playAll, shuffleAll }
}
