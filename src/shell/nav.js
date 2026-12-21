import { Home, Library, Mic2, BarChart3, Settings, HardDrive, Scissors, Sparkles } from 'lucide-react'

const BASE = ''

/** Single source of truth for navigation (sidebar + mobile tab bar). */
export const PRIMARY_NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: `${BASE}/clips`, label: 'Clips', icon: Scissors },
  { to: `${BASE}/library`, label: 'Library', icon: Library },
  // The assistant talks to a model router on this machine, so only local development shows it.
  ...(import.meta.env.DEV ? [{ to: `${BASE}/assistant`, label: 'Assistant', icon: Sparkles }] : []),
]

export const SECONDARY_NAV = [
  { to: `${BASE}/artists`, label: 'Artists', icon: Mic2 },
  { to: `${BASE}/local-music`, label: 'Local files', icon: HardDrive },
  { to: `${BASE}/stats`, label: 'Stats', icon: BarChart3 },
  { to: `${BASE}/settings`, label: 'Settings', icon: Settings },
]

export const MOBILE_NAV = [...PRIMARY_NAV, SECONDARY_NAV[0], SECONDARY_NAV[3]]
export { BASE }
