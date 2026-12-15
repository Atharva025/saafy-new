import { getSongImageUrl } from './forYouUtils'
import { MOOD_BENTO_ITEMS } from './forYouSections'
import ForYouModuleHeader from './ForYouModuleHeader'
import { getSurfaceRaised } from './forYouTokens'

export default function ForYouMoodBento({
  themed,
  isMobile,
  isDark,
  colors,
  fonts,
  onPlayFirst,
  onScrollToShelf,
}) {
  const tiles = MOOD_BENTO_ITEMS
    .map((item) => {
      const block = themed[item.themedKey]
      const songs = block?.songs
      if (!songs?.length) return null
      return {
        ...item,
        label: block.title || item.label,
        image: getSongImageUrl(songs[0]),
        firstSong: songs[0],
        songs,
      }
    })
    .filter(Boolean)

  if (tiles.length === 0) return null

  const surface = getSurfaceRaised(isDark, colors)

  return (
    <section>
      <ForYouModuleHeader title="Moods" subtitle="Quick mixes" fonts={fonts} colors={colors} />
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, 1fr)',
          gap: '1px',
          background: colors.border,
          border: surface.border,
          borderRadius: 'var(--fy-radius, 8px)',
          overflow: 'hidden',
        }}
      >
        {tiles.map((tile) => (
          <div
            key={tile.key}
            className="for-you-mood-card"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '12px 14px',
              background: isDark ? colors.paperDark : colors.paper,
            }}
          >
            <button
              type="button"
              onClick={() => onPlayFirst(tile.firstSong, tile.songs)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                flex: 1,
                minWidth: 0,
                padding: 0,
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div style={{ width: 56, height: 56, borderRadius: 6, overflow: 'hidden', flexShrink: 0, background: colors.paperDarker }}>
                {tile.image && <img src={tile.image} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
              </div>
              <span style={{ fontFamily: fonts.primary, fontWeight: 600, fontSize: '0.9375rem', color: colors.ink }}>{tile.label}</span>
            </button>
            <button type="button" className="fy-btn-ghost for-you-mood-card" onClick={() => onScrollToShelf(tile.shelfId)}>
              Explore
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}
