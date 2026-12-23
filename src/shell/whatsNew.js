import { CHANGELOG, compareVersions } from '@/changelog'
import { isDesktop } from '@/lib/desktop'

// Release notes (src/changelog.js), and whether this browser or the Windows app has shown the latest ones.

// Not under the 'saafy_' prefix, so "Clear local cache" doesn't bring old news back.
const SEEN = 'saafy-seen-version'
const LATEST = CHANGELOG[0].version

let unseen = false
try {
  const seen = localStorage.getItem(SEEN)
  unseen = !seen || compareVersions(LATEST, seen) > 0 // someone new sees the latest news too
} catch { /* without storage it would open on every visit */ }

/** True until the news has been opened once. */
export const hasNews = () => unseen

export function markNewsSeen() {
  unseen = false
  try { localStorage.setItem(SEEN, LATEST) } catch { /* private mode */ }
}

const forHere = (items = []) => items.filter((item) => isDesktop || !item.desktop)
const lines = (items) => forHere(items).map((item) => item.text || item)

/** The releases without what only applies to the Windows app, unless this is the Windows app. */
export const RELEASES = CHANGELOG.map((r) => ({ ...r, features: forHere(r.features), improved: lines(r.improved), fixed: lines(r.fixed) }))
