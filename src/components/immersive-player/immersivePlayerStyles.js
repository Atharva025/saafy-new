export const IMMERSIVE_PLAYER_STYLES = `
  @keyframes morphA {
    0% { transform: translate(0, 0) scale(1); opacity: 0.5; }
    100% { transform: translate(2%, 2%) scale(1.04); opacity: 0.7; }
  }
  @keyframes morphB {
    0% { transform: translate(0, 0) scale(1); opacity: 0.4; }
    100% { transform: translate(-2%, -2%) scale(1.03); opacity: 0.55; }
  }
  @keyframes pulseGlow {
    from { opacity: 0.6; transform: scale(0.9); }
    to { opacity: 1; transform: scale(1.1); }
  }
  @keyframes vinylSpin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  .vinyl-spin {
    animation: vinylSpin 4.5s linear infinite;
  }
  .ske-spring-btn {
    transition: transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.15s ease;
  }
  .ske-spring-btn:active:not(:disabled) {
    transform: scale(0.94);
  }
  .ske-raised {
    box-shadow:
      2px 3px 10px rgba(0,0,0,0.5),
      -1px -1px 4px rgba(255,255,255,0.07),
      inset 0 1px 1px rgba(255,255,255,0.18),
      inset 0 -1px 2px rgba(0,0,0,0.35);
  }
  .immersive-glass-screw {
    position: absolute;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: linear-gradient(145deg, rgba(255,255,255,0.22), rgba(0,0,0,0.35));
    box-shadow: inset 0 1px 2px rgba(0,0,0,0.55), 0 1px 0 rgba(255,255,255,0.08);
    pointer-events: none;
    opacity: 0.65;
  }
  @media (prefers-reduced-motion: reduce) {
    .vinyl-spin { animation: none !important; }
  }
  .immersive-icon-btn {
    transition: background 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
  }
  .immersive-icon-btn:hover {
    background: rgba(255,255,255,0.1) !important;
    border-color: rgba(255,255,255,0.18) !important;
  }
  .immersive-icon-btn:active {
    transform: scale(0.96);
  }
  .immersive-icon-btn:focus-visible {
    outline: 2px solid rgba(255,255,255,0.45);
    outline-offset: 2px;
  }
  .immersive-tab-btn {
    transition: background 0.22s ease, color 0.22s ease, box-shadow 0.22s ease;
  }
  .immersive-tab-btn:focus-visible {
    outline: 2px solid rgba(255,255,255,0.4);
    outline-offset: 2px;
  }
  .immersive-transport-btn {
    transition: color 0.15s ease, transform 0.15s ease, opacity 0.15s ease;
  }
  .immersive-transport-btn:hover:not(:disabled) {
    color: rgba(255,255,255,0.95) !important;
    transform: scale(1.05);
  }
  .immersive-play-btn {
    transition: transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.18s ease;
  }
  .immersive-play-btn:hover:not(:disabled) {
    transform: scale(1.04);
  }
  .immersive-play-btn:active:not(:disabled) {
    transform: scale(0.97);
  }
`

export const shelfMotionVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: (i) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.05, duration: 0.4, ease: [0.16, 1, 0.3, 1] },
  }),
}
