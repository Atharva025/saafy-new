import ForYouShelf from './ForYouShelf'
import ForYouRail from './ForYouRail'
import ForYouTrackCard from './ForYouTrackCard'

export default function ForYouJumpBackIn({
  listeningHistory,
  currentSong,
  isMobile,
  isDark,
  colors,
  fonts,
  onPlaySong,
}) {
  const items = (listeningHistory || []).slice(0, 8)
  if (items.length === 0) return null

  return (
    <ForYouShelf
      id="shelf-jump-back"
      title="Jump back in"
      subtitle="Pick up where you left off"
      fonts={fonts}
      colors={colors}
      onShowAll={() => {
        document.getElementById('shelf-jump-back')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }}
    >
      <ForYouRail isMobile={isMobile} colors={colors}>
        {items.map((song) => (
          <ForYouTrackCard
            key={song.id}
            song={song}
            variant={isMobile ? 'rail' : 'wide'}
            isActive={currentSong && String(currentSong.id) === String(song.id)}
            onPlay={(s) => onPlaySong(s)}
            fonts={fonts}
            colors={colors}
            isDark={isDark}
            isMobile={isMobile}
          />
        ))}
      </ForYouRail>
    </ForYouShelf>
  )
}
