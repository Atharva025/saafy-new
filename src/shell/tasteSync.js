import { authenticatedFetch } from '@/lib/api'
import { forgetPreferences } from './assistantStore'
import { readTaste, writeTaste } from './taste'

// One taste profile, kept on the account (`user.settings.assistant`). The copy in the
// browser is what Home reads, and what a signed-out visitor has.
let account = null

async function request(body) {
  const response = await authenticatedFetch('/api/agent/preferences', body && {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const data = await response.json()
  if (!data.success) throw new Error(data.error)
  return data
}

/** Call when the signed-in user changes. `userId` is null when signed out. */
export async function syncTaste(userId) {
  account = userId
  const local = readTaste()
  // Someone else's picks never carry over to the next person on this browser.
  if (local.owner && local.owner !== userId) writeTaste({ languages: [], artists: [] })
  if (!userId) return
  try {
    const { preferences, saved } = await request()
    if (account !== userId) return
    const mine = readTaste()
    if (saved) writeTaste({ languages: preferences.languages, artists: preferences.favourite, avoid: preferences.avoid }, userId)
    else if (mine.languages.length || mine.artists.length) await saveTaste(mine)
  } catch { /* offline: the browser copy still works */ }
}

/** Resolves to false when it couldn't reach the account. `note` is in the listener's own words. */
export async function saveTaste({ languages, artists, note }) {
  writeTaste({ languages, artists, avoid: readTaste().avoid }, account || undefined)
  if (!account) return true
  try {
    await request({ preferences: { languages, favourite: artists }, addNote: note })
    forgetPreferences()
    return true
  } catch {
    return false
  }
}
