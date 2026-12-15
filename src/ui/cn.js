/** Join class names, skipping falsy values. */
export const cn = (...parts) => parts.filter(Boolean).join(' ')

/** Shared keyboard focus ring: visible for keyboard users only. */
export const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sf-accent'
