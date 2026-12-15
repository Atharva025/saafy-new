import { getSurfaceRaised } from './forYouTokens'

export default function ForYouShelfSkeleton({ count = 6, isDark, colors, isMobile }) {
  const surface = getSurfaceRaised(isDark, colors)
  const width = isMobile ? '140px' : 'var(--fy-rail-card-width, 160px)'

  return (
    <div
      className="for-you-shelf-skeleton"
      style={{
        display: 'flex',
        gap: isMobile ? '10px' : '14px',
        overflow: 'hidden',
        paddingBottom: '4px',
      }}
      aria-hidden
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{ flex: '0 0 auto', width }}>
          <div
            style={{
              aspectRatio: '1',
              borderRadius: 'var(--fy-radius, 12px)',
              background: surface.background,
              border: surface.border,
              marginBottom: '8px',
              animation: 'forYouSkeletonPulse 1.4s ease-in-out infinite',
              animationDelay: `${i * 0.08}s`,
            }}
          />
          <div
            style={{
              height: '12px',
              width: '85%',
              borderRadius: '6px',
              background: surface.background,
              marginBottom: '6px',
            }}
          />
          <div style={{ height: '10px', width: '60%', borderRadius: '6px', background: surface.background }} />
        </div>
      ))}
    </div>
  )
}
