import { getSongImageUrl } from './forYouUtils'
import { LANGUAGE_HUB_ITEMS } from './forYouSections'
import ForYouModuleHeader from './ForYouModuleHeader'

export default function ForYouLanguageHub({
  discovery,
  isMobile,
  colors,
  fonts,
  onScrollToShelf,
  onPlayFirst,
}) {
  const tiles = LANGUAGE_HUB_ITEMS
    .map((item) => {
      const songs = discovery[item.discoveryKey]?.songs
      if (!songs?.length) return null
      return {
        ...item,
        image: getSongImageUrl(songs[0]),
        firstSong: songs[0],
        allSongs: songs,
      }
    })
    .filter(Boolean)

  if (tiles.length === 0) return null

  return (
    <section>
      <ForYouModuleHeader title="Languages" subtitle="Browse by region" fonts={fonts} colors={colors} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {tiles.map((tile) => (
          <div
            key={tile.id}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 8px 6px 6px',
              borderRadius: 'var(--fy-radius, 8px)',
              border: `1px solid ${colors.border}`,
              background: 'transparent',
            }}
          >
            {tile.image && (
              <img src={tile.image} alt="" style={{ width: 32, height: 32, borderRadius: 4, objectFit: 'cover' }} />
            )}
            <button
              type="button"
              className="for-you-lang-chip"
              onClick={() => onPlayFirst(tile.firstSong, tile.allSongs)}
              style={{
                border: 'none',
                background: 'none',
                cursor: 'pointer',
                fontFamily: fonts.primary,
                fontSize: '0.875rem',
                fontWeight: 500,
                color: colors.ink,
                padding: '4px 4px',
              }}
            >
              {tile.label}
            </button>
            <span style={{ color: colors.rule }}>|</span>
            <button
              type="button"
              className="fy-btn-ghost for-you-lang-chip"
              onClick={() => {
                if (document.getElementById(tile.shelfId)) onScrollToShelf(tile.shelfId)
                else onPlayFirst(tile.firstSong, tile.allSongs)
              }}
            >
              Shelf
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}
