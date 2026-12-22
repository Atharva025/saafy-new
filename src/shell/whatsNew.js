import { APP_VERSION, CHANGELOG, compareVersions } from '@/changelog'

// Which releases this browser has not been told about yet.
// Imported first in main.jsx: "used Saafy before" is judged by stored data, so it has to run before the app writes any.

// Not under the 'saafy_' prefix, so "Clear local cache" doesn't bring old news back.
const SEEN_KEY = 'saafy-seen-version'

function remember() {
  try { localStorage.setItem(SEEN_KEY, APP_VERSION) } catch { /* private mode */ }
}

function findUnseen() {
  try {
    const seen = localStorage.getItem(SEEN_KEY)
    if (seen) return CHANGELOG.filter((r) => compareVersions(r.version, seen) > 0)
    if (localStorage.length > 0) return CHANGELOG.slice(0, 1) // used Saafy before releases were tracked
  } catch {
    return [] // without storage it would open on every visit
  }
  remember() // first visit: everything is new, so there is nothing to announce
  return []
}

const unseen = findUnseen()
let announced = unseen.length === 0

/** True until the news has been opened once. */
export const hasNews = () => !announced

export function markNewsSeen() {
  announced = true
  remember()
}

/** The releases to show: everything missed since the last visit, or else the latest one. */
export const newsReleases = () => (unseen.length ? unseen : CHANGELOG.slice(0, 1))
