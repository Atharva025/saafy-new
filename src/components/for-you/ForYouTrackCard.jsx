import { getSongImageUrl } from './forYouUtils'
import { getSurfaceRaised } from './forYouTokens'

export default function ForYouTrackCard({
  song,
  onPlay,
  onAddToQueue: _onAddToQueue,
  fonts,
  colors,
  isDark,
  isMobile,
  isActive = false,
  variant = 'rail',
}) {
  const img = getSongImageUrl(song)
  const title = song.name || song.title || 'Unknown'
  const artist = song.primaryArtists || song.artist || ''
  const isWide = variant === 'wide'
  const width = isWide
    ? (isMobile ? 'min(72vw, 260px)' : 'min(280px, 32vw)')
    : 'var(--fy-rail-card-width, 160px)'
  const surface = getSurfaceRaised(isDark, colors)

  return (
    <div className="for-you-track-card" style={{ flex: '0 0 auto', width }}>
      <button
        type="button"
        onClick={() => onPlay?.(song)}
        aria-label={`Play ${title}`}
        style={{
          width: '100%',
          padding: 0,
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <div style={{ display: isWide ? 'flex' : 'block', gap: isWide ? '12px' : undefined, alignItems: isWide ? 'center' : undefined }}>
          <div
            style={{
              width: isWide ? (isMobile ? '56px' : '64px') : '100%',
              aspectRatio: '1',
              flexShrink: 0,
              borderRadius: 'var(--fy-radius, 8px)',
              overflow: 'hidden',
              marginBottom: isWide ? 0 : '10px',
              border: isActive ? `2px solid ${colors.accent}` : surface.border,
              background: colors.paperDarker,
            }}
          >
            {img ? (
              <img src={img} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            ) : null}
          </div>
          <div style={{ minWidth: 0, flex: isWide ? 1 : undefined }}>
            <div
              style={{
                fontFamily: fonts.primary,
                fontSize: isWide ? '0.9375rem' : '0.875rem',
                fontWeight: 500,
                color: isActive ? colors.accent : colors.ink,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {title}
            </div>
            {artist && (
              <div
                style={{
                  fontFamily: fonts.primary,
                  fontSize: '0.8125rem',
                  color: colors.inkMuted,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  marginTop: '2px',
                }}
              >
                {artist}
              </div>
            )}
          </div>
        </div>
      </button>
    </div>
  )
}
