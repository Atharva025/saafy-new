import { forYouType } from './forYouTokens'

export default function ForYouModuleHeader({
  eyebrow,
  title,
  subtitle,
  action,
  fonts,
  colors,
}) {
  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: '16px',
        marginBottom: '16px',
      }}
    >
      <div>
        {eyebrow && (
          <p
            style={{
              fontFamily: fonts.primary,
              color: colors.inkMuted,
              margin: '0 0 4px',
              ...forYouType.eyebrow,
            }}
          >
            {eyebrow}
          </p>
        )}
        <h2
          style={{
            fontFamily: fonts.display,
            fontSize: forYouType.sectionTitle.fontSize,
            fontWeight: forYouType.sectionTitle.fontWeight,
            color: colors.ink,
            margin: 0,
            letterSpacing: forYouType.sectionTitle.letterSpacing,
            lineHeight: 1.2,
          }}
        >
          {title}
        </h2>
        {subtitle && (
          <p
            style={{
              fontFamily: fonts.primary,
              fontSize: forYouType.meta,
              color: colors.inkMuted,
              margin: '6px 0 0',
              lineHeight: 1.4,
            }}
          >
            {subtitle}
          </p>
        )}
      </div>
      {action}
    </header>
  )
}
