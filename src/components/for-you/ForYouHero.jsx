import { Play, Shuffle, RefreshCw, Music2 } from 'lucide-react'
import { getSongImageUrl } from './forYouUtils'
import ForYouHeroSkeleton from './ForYouHeroSkeleton'

export default function ForYouHero({
  isMobile,
  isDark,
  colors,
  fonts,
  heroBlurUrl: _heroBlurUrl,
  greetingLine,
  contextLine,
  mixLanguagePills = [],
  formatDate,
  featuredSongs,
  featuredLoading,
  currentSong,
  isPlaying,
  inRecommendationMode,
  compactArt: _compactArt,
  onPlayMix,
  onShuffle,
  onRefresh,
}) {
  if (featuredLoading && !inRecommendationMode) {
    return <ForYouHeroSkeleton isMobile={isMobile} isDark={isDark} colors={colors} />
  }

  if (!featuredLoading && !featuredSongs.length && !inRecommendationMode) {
    return (
      <section style={{ padding: isMobile ? '8px 0 16px' : '12px 0 24px' }}>
        <Music2 size={32} color={colors.inkLight} style={{ marginBottom: '12px' }} />
        <h2 style={{ fontFamily: fonts.display, fontSize: '1.25rem', fontWeight: 700, color: colors.ink, margin: '0 0 8px' }}>
          Your mix is empty
        </h2>
        <p style={{ fontFamily: fonts.primary, fontSize: '0.875rem', color: colors.inkMuted, margin: '0 0 16px' }}>
          Refresh your library to load personalized picks.
        </p>
        <button type="button" className="fy-btn-primary" onClick={onRefresh}>
          Refresh library
        </button>
      </section>
    )
  }

  const metaParts = [formatDate(), ...mixLanguagePills].filter(Boolean)
  const seedImage = inRecommendationMode ? getSongImageUrl(currentSong) : null

  return (
    <section style={{ padding: isMobile ? '4px 0 8px' : '8px 0 12px' }}>
      <p style={{ fontFamily: fonts.primary, fontSize: '0.8125rem', color: colors.inkMuted, margin: '0 0 8px' }}>
        {inRecommendationMode ? 'Listening session' : 'For you'}
      </p>

      <h1
        style={{
          fontFamily: fonts.display,
          fontSize: isMobile ? '1.75rem' : '2rem',
          fontWeight: 700,
          color: colors.ink,
          margin: '0 0 10px',
          letterSpacing: '-0.02em',
          lineHeight: 1.15,
        }}
      >
        {greetingLine}
      </h1>

      {!inRecommendationMode && (
        <p
          style={{
            fontFamily: fonts.primary,
            fontSize: '0.9375rem',
            color: colors.inkMuted,
            margin: '0 0 12px',
            lineHeight: 1.5,
            maxWidth: '560px',
          }}
        >
          {contextLine}
        </p>
      )}

      {inRecommendationMode && currentSong && (
        <button
          type="button"
          onClick={onPlayMix}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            width: '100%',
            maxWidth: '400px',
            marginBottom: '14px',
            padding: '8px 0',
            border: 'none',
            borderBottom: `1px solid ${colors.border}`,
            background: 'transparent',
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          {seedImage && (
            <img
              src={seedImage}
              alt=""
              style={{ width: 48, height: 48, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
            />
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: fonts.primary, fontSize: '0.75rem', color: colors.inkMuted }}>Inspired by</div>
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
              {currentSong.name || currentSong.title}
            </div>
          </div>
        </button>
      )}

      {metaParts.length > 0 && (
        <p style={{ fontFamily: fonts.mono, fontSize: '0.75rem', color: colors.inkLight, margin: '0 0 16px' }}>
          {metaParts.join(' · ')}
        </p>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
        <button
          type="button"
          className="fy-btn-primary"
          onClick={onPlayMix}
          disabled={!featuredSongs.length || featuredLoading}
        >
          <Play size={16} fill="currentColor" />
          {currentSong && isPlaying ? 'Continue' : 'Play mix'}
        </button>
        <button type="button" className="fy-btn-secondary" onClick={onShuffle}>
          <Shuffle size={15} />
          Shuffle
        </button>
        {!isMobile && (
          <button type="button" className="fy-btn-secondary fy-btn-icon" onClick={onRefresh} aria-label="Refresh">
            <RefreshCw size={16} />
          </button>
        )}
      </div>
    </section>
  )
}
