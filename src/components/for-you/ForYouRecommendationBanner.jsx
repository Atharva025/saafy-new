import { getSongImageUrl } from './forYouUtils'

export default function ForYouRecommendationBanner({ currentSong, colors, fonts, isMobile }) {
  if (!currentSong) return null
  const img = getSongImageUrl(currentSong)
  const title = currentSong.name || currentSong.title || 'This track'

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        padding: isMobile ? '12px 0' : '14px 0',
        borderTop: `1px solid ${colors.border}`,
        borderBottom: `1px solid ${colors.border}`,
      }}
    >
      {img && (
        <img
          src={img}
          alt=""
          style={{ width: 48, height: 48, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
        />
      )}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: fonts.primary, fontSize: '0.8125rem', color: colors.inkMuted }}>Based on your current track</div>
        <div
          style={{
            fontFamily: fonts.primary,
            fontWeight: 600,
            fontSize: '0.9375rem',
            color: colors.ink,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {title}
        </div>
      </div>
    </div>
  )
}
