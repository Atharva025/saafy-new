/**
 * For You — flat, product UI tokens (no glass / ambient effects).
 */

export const forYouLayout = {
  maxWidth: '1120px',
  sectionGap: '40px',
  paddingX: '0',
  paddingTop: 'clamp(12px, 2vh, 20px)',
}

export function getSurfaceRaised(isDark, colors) {
  return {
    background: isDark ? colors.paperDark : colors.paper,
    border: `1px solid ${colors.border}`,
    boxShadow: 'none',
  }
}

export function getForYouCssVars({ colors }) {
  return {
    '--fy-surface': colors.paperDark,
    '--fy-border': colors.border,
    '--fy-radius': '8px',
    '--fy-rail-card-width': 'clamp(148px, 14vw, 172px)',
    '--fy-section-gap': forYouLayout.sectionGap,
  }
}

export const forYouType = {
  sectionTitle: {
    fontSize: '1.375rem',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  cardTitle: '0.875rem',
  meta: '0.8125rem',
  eyebrow: {
    fontSize: '0.8125rem',
    fontWeight: 500,
    letterSpacing: '0',
  },
}
