import { useSyncExternalStore } from 'react'
import { authenticatedFetch } from '@/lib/api'

// Artists you follow: [{ id, name, image }], newest first. Kept on the account when signed in; the copy in the
// browser is what the pages read, and what a signed-out visitor has.
const KEY = 'saafy_following'
const listeners = new Set()
let account = null
let state = read()

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return { owner: saved?.owner || null, artists: Array.isArray(saved?.artists) ? saved.artists : [] }
  } catch { return { owner: null, artists: [] } }
}

function set(artists, owner = account) {
  state = { owner, artists }
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* private mode */ }
  listeners.forEach((l) => l())
}

async function request(change) {
  const response = await authenticatedFetch('/api/users/following', change && {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change),
  })
  const data = await response.json()
  if (!data.success) throw new Error(data.error)
  return data.following
}

/** Call when the signed-in user changes. `userId` is null when signed out. */
export async function syncFollowing(userId) {
  account = userId || null
  // Someone else's list never carries over to the next person on this browser.
  if (state.owner && state.owner !== account) set([])
  if (!account) return
  try {
    // followed before signing in: add those to the account
    const list = await request(!state.owner && state.artists.length ? { add: state.artists } : undefined)
    if (account === userId) set(list)
  } catch { /* offline: the browser copy still works */ }
}

/** Follows or unfollows. Resolves to false, with nothing changed, when the account couldn't be reached. */
export async function toggleFollow(artist) {
  const id = String(artist.id)
  const before = state.artists
  const on = !before.some((a) => a.id === id)
  const entry = { id, name: artist.name, image: artist.image }
  const apply = (list, follow) => (follow ? [entry, ...list.filter((a) => a.id !== id)] : list.filter((a) => a.id !== id))
  set(apply(before, on))
  if (!account) return true
  try {
    await request(on ? { add: [entry] } : { remove: [id] })
    return true
  } catch {
    set(apply(state.artists, !on))
    return false
  }
}

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l) }
export const useFollowing = () => useSyncExternalStore(subscribe, () => state.artists)
