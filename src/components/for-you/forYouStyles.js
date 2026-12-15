export const FOR_YOU_PAGE_STYLES = `
  .fy-btn-primary,
  .for-you-hero-btn.fy-btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 18px;
    border-radius: 8px;
    border: none;
    cursor: pointer;
    font-family: var(--font-primary, 'Sora', sans-serif);
    font-size: 0.875rem;
    font-weight: 600;
    color: #fff;
    background: var(--color-accent);
  }
  .fy-btn-primary:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .fy-btn-secondary,
  .for-you-hero-btn.fy-btn-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 16px;
    border-radius: 8px;
    border: 1px solid var(--fy-border, var(--color-border));
    background: transparent;
    cursor: pointer;
    font-family: var(--font-primary, 'Sora', sans-serif);
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--color-ink);
  }
  .fy-btn-ghost {
    border: none;
    background: transparent;
    cursor: pointer;
    font-family: var(--font-primary, 'Sora', sans-serif);
    font-size: 0.8125rem;
    font-weight: 500;
    color: var(--color-ink-muted);
    padding: 0;
  }
  .fy-btn-ghost:hover {
    color: var(--color-ink);
    text-decoration: underline;
  }
  .fy-btn-icon {
    min-width: 40px;
    width: 40px;
    padding: 0;
  }
  .fy-btn-primary:focus-visible,
  .fy-btn-secondary:focus-visible,
  .for-you-track-row:focus-visible,
  .for-you-track-card button:focus-visible,
  .for-you-lang-chip:focus-visible,
  .for-you-mood-card:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }
  .for-you-rail-track > * {
    scroll-snap-align: start;
  }
  .for-you-page-root {
    gap: var(--fy-section-gap, 40px);
  }
  @keyframes forYouSkeletonPulse {
    0%, 100% { opacity: 0.4; }
    50% { opacity: 0.65; }
  }
`

export const shelfMotionVariants = {
  hidden: { opacity: 1, y: 0 },
  visible: { opacity: 1, y: 0 },
}
