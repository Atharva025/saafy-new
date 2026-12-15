import { usePlayer } from '@/context/PlayerContext'
import { useTheme } from '@/context/ThemeContext'
import { useResponsive } from '@/hooks/useResponsive'
import ForYouRail from './ForYouRail'
import ForYouTrackCard from './ForYouTrackCard'
import ForYouShelfSkeleton from './ForYouShelfSkeleton'

export default function ForYouShelfRail({
  songs,
  loading,
  onPlaySong,
  onAddToQueue,
  isMobile: isMobileProp,
}) {
  const { colors, fonts, isDark } = useTheme()
  const { isMobile: isMobileHook } = useResponsive()
  const isMobile = isMobileProp ?? isMobileHook
  const { currentSong } = usePlayer()

  if (loading) {
    return <ForYouShelfSkeleton isDark={isDark} colors={colors} isMobile={isMobile} />
  }

  if (!songs?.length) {
    return null
  }

  const handlePlay = (song) => {
    if (onPlaySong) onPlaySong(song, songs)
  }

  return (
    <ForYouRail isMobile={isMobile} colors={colors}>
      {songs.map((song) => (
        <ForYouTrackCard
          key={song.id}
          song={song}
          onPlay={handlePlay}
          onAddToQueue={onAddToQueue}
          fonts={fonts}
          colors={colors}
          isDark={isDark}
          isMobile={isMobile}
          isActive={currentSong && String(currentSong.id) === String(song.id)}
          variant="rail"
        />
      ))}
    </ForYouRail>
  )
}
