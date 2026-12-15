import { getSongImageUrl } from './forYouUtils'

export default function ForYouTrackRow({
  song,
  index,
  onPlay,
  fonts,
  colors,
  isActive,
}) {
  const img = getSongImageUrl(song)
  const title = song.name || song.title || 'Unknown'
  const num = String(index + 1).padStart(2, '0')

  return (
    <button
      type="button"
      className="for-you-track-row"
      onClick={() => onPlay(song)}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        width: '100%',
        padding: '8px 0',
        border: 'none',
        borderBottom: `1px solid ${colors.rule}`,
        cursor: 'pointer',
        textAlign: 'left',
        background: 'transparent',
      }}
    >
      <span style={{ width: '24px', fontFamily: fonts.mono, fontSize: '0.75rem', color: colors.inkLight, flexShrink: 0 }}>
        {num}
      </span>
      <div style={{ width: 48, height: 48, borderRadius: 6, overflow: 'hidden', flexShrink: 0, background: colors.paperDarker }}>
        {img && <img src={img} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontFamily: fonts.primary,
            fontWeight: isActive ? 600 : 500,
            fontSize: '0.9375rem',
            color: isActive ? colors.accent : colors.ink,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {title}
        </div>
        <div
          style={{
            fontFamily: fonts.primary,
            fontSize: '0.8125rem',
            color: colors.inkMuted,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {song.primaryArtists}
        </div>
      </div>
    </button>
  )
}
