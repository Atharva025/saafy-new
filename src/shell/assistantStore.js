import { useSyncExternalStore } from 'react'
import { authenticatedFetch, formatSongs } from '@/lib/api'
import { readTaste, writeTaste } from './taste'
import { toTrack } from './track'

// The chat lives outside the page, so leaving it (even mid-answer) loses nothing.
// It is kept for this visit only.
let state = { owner: null, messages: [], busy: false, about: null, preferences: null, saved: false, preferencesError: false }
let generation = 0
const listeners = new Set()
const set = (next) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}
const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useAssistant = () => useSyncExternalStore(subscribe, () => state)

export function resetChat(owner = state.owner, about = null) {
  generation += 1
  const other = owner !== state.owner
  set({ owner, messages: [], busy: false, about, ...(other && { preferences: null, saved: false, preferencesError: false }) })
}

async function preferencesRequest(options) {
  const response = await authenticatedFetch('/api/agent/preferences', options)
  const data = await response.json()
  if (!data.success) throw new Error(data.error)
  return data
}

export async function loadPreferences() {
  const owner = state.owner
  set({ preferencesError: false })
  try {
    const data = await preferencesRequest()
    if (owner === state.owner) set({ preferences: data.preferences, saved: data.saved })
  } catch {
    if (owner === state.owner) set({ preferencesError: true })
  }
}

/** Resolves to false when it couldn't be saved. */
export async function savePreferences(preferences) {
  const owner = state.owner
  try {
    const data = await preferencesRequest({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ preferences }) })
    if (owner === state.owner) set({ preferences: data.preferences, saved: true })
    // Home reads the same profile
    writeTaste({ languages: data.preferences.languages, artists: data.preferences.favourite, avoid: data.preferences.avoid }, owner)
    return true
  } catch {
    return false
  }
}

/** The profile changed elsewhere, so it is read again next time. */
export const forgetPreferences = () => set({ preferences: null, saved: false })

/** Only local development has the assistant, and it can't look up files from this device. */
export const canAsk = (song) => import.meta.env.DEV && !!song?.id && !String(song.id).startsWith('local')

/** Opens the assistant with a song attached, from anywhere in the app. */
export function askAbout(song) {
  set({ about: song })
  window.location.hash = '#/assistant'
}

export const clearAbout = () => set({ about: null })

// Earlier picks go back as text, so "more like the second one" makes sense.
const toHistory = (m) => ({
  role: m.role,
  content: m.about
    ? `${m.text}\n(About the song “${m.about.title}” by ${m.about.artist})`
    : m.songs?.length
    ? `${m.text}\n(${m.playlistName ? `Playlist draft "${m.playlistName}"` : 'Shown'}: ${m.songs.map((s, i) => `${i + 1}. ${s.name} by ${s.artists?.primary?.[0]?.name || 'unknown'}`).join('; ')})`
    : m.text,
})

// What is on the player, set by the composer so questions like "faster" make sense.
let playing = null
export const setPlaying = (song) => {
  const track = song && toTrack(song)
  playing = track ? { name: track.title, artist: track.artist } : null
}

async function request() {
  const mine = generation
  set({ busy: true })
  let answer
  try {
    const response = await authenticatedFetch('/api/agent/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: state.messages.filter((m) => !m.error).slice(-10).map(toHistory),
        taste: readTaste(),
        playing,
        voice: !!state.messages.findLast((m) => m.role === 'user')?.voice,
        songId: state.messages.findLast((m) => m.role === 'user')?.about?.id,
      }),
    })
    const data = await response.json()
    if (data.preferences && mine === generation) set({ preferences: data.preferences, saved: true })
    answer = data.success
      ? { role: 'assistant', text: data.reply, songs: formatSongs(data.songs), playlistName: data.playlistName, isDraft: !!data.playlistName, remembered: data.remembered, forgotten: data.forgotten, actions: data.actions?.map((a) => (a.songs ? { ...a, songs: formatSongs(a.songs) } : a)) }
      : { role: 'assistant', text: data.error || 'Something went wrong.', error: true }
  } catch {
    answer = { role: 'assistant', text: 'Couldn’t reach the assistant. Check your connection.', error: true }
  }
  if (mine === generation) set({ messages: [...state.messages, answer], busy: false })
}

/** Edits to a playlist draft stay with the chat. */
export function updateMessage(index, patch) {
  set({ messages: state.messages.map((m, i) => (i === index ? { ...m, ...patch } : m)) })
}

export function ask(text, { voice = false } = {}) {
  const question = text.trim()
  if (!question || state.busy) return
  const about = state.about ? toTrack(state.about) : null
  set({ messages: [...state.messages, { role: 'user', text: question, voice, about: about && { id: about.id, title: about.title, artist: about.artist } }] })
  request()
}

/** Drops the failed answer and sends the same question again. */
export function retry() {
  if (state.busy || !state.messages.at(-1)?.error) return
  set({ messages: state.messages.slice(0, -1) })
  request()
}
