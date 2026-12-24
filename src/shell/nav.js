import { Home, Library, Mic2, BarChart3, Settings, Scissors, Sparkles, Search, Disc3, TrendingUp } from 'lucide-react'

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
  { to: `${BASE}/releases`, label: 'New releases', short: 'New', icon: Disc3 },
  { to: `${BASE}/charts`, label: 'Charts', icon: TrendingUp },
  { to: `${BASE}/artists`, label: 'Artists', icon: Mic2 },
  { to: `${BASE}/stats`, label: 'Stats', icon: BarChart3 },
  { to: `${BASE}/settings`, label: 'Settings', icon: Settings },
]

const at = (path) => PRIMARY_NAV.find((n) => n.to === path)
export const SEARCH = { to: `${BASE}/search`, label: 'Search', icon: Search }

/** Phone tab bar, and the top of the tablet rail. */
export const TABS = [at('/'), SEARCH, at('/library'), at('/clips'), at('/assistant')].filter(Boolean)

/** What the phone's top bar holds: the search field, the title of a tab, or a back button. */
export const barFor = (pathname) => (pathname === SEARCH.to ? 'search' : TABS.some((t) => t.to === pathname) ? 'root' : 'detail')
export { BASE }
