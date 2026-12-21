import { Home, Library, Mic2, BarChart3, Settings, Scissors, Sparkles } from 'lucide-react'

const BASE = ''

/** Single source of truth for navigation (sidebar + mobile tab bar). */
export const PRIMARY_NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: `${BASE}/clips`, label: 'Clips', icon: Scissors },
  { to: `${BASE}/library`, label: 'Library', icon: Library },
  // Local development always shows it. The live site shows it once VITE_ASSISTANT_ENABLED=1 is set in Vercel,
  // which is done after AGENT_BASE_URL points at a model endpoint the server can reach.
  ...(import.meta.env.DEV || import.meta.env.VITE_ASSISTANT_ENABLED === '1' ? [{ to: `${BASE}/assistant`, label: 'Assistant', icon: Sparkles }] : []),
]

export const SECONDARY_NAV = [
  { to: `${BASE}/artists`, label: 'Artists', icon: Mic2 },
  { to: `${BASE}/stats`, label: 'Stats', icon: BarChart3 },
  { to: `${BASE}/settings`, label: 'Settings', icon: Settings },
]

// phone tab bar: the main pages, then Artists and Settings
export const MOBILE_NAV = [...PRIMARY_NAV, ...SECONDARY_NAV.filter((n) => n.label === 'Artists' || n.label === 'Settings')]
export { BASE }
