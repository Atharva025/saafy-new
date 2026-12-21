import { readTaste } from '../taste'
import { toTrack } from '../track'

export const greeting = (hour = new Date().getHours()) => (hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening')

/** History from the database may carry artists as a list instead of a string. Empty when unknown. */
const artistOf = (song) => {
  const name = String(song.primaryArtists || song.artists?.primary?.[0]?.name || song.artist || '').split(',')[0].trim()
  return /^unknown/i.test(name) ? '' : name
}

/** The artists this listener comes back to, each with a cover from one of their songs. */
export function topArtists(history = [], liked = [], count = 4) {
  const seen = new Map()
  for (const song of [...history, ...liked]) {
    if (!song?.id) continue
    const track = toTrack(song)
    const name = artistOf(song)
    if (!name) continue
    const entry = seen.get(name) || { name, image: track.image, count: 0 }
    entry.count += 1
    seen.set(name, entry)
  }
  return [...seen.values()].sort((a, b) => b.count - a.count).slice(0, count)
}

/**
 * Four things to ask, built from what we know: likes, recent plays, preferences.
 * Generic ones fill the gaps for a new account.
 */
export function ideas({ history = [], liked = [], preferences }) {
  const taste = readTaste()
  const language = preferences?.languages?.[0] || taste.languages[0]
  const era = preferences?.eras?.[0]
  const artists = topArtists(history, liked, 2).map((a) => a.name)
  const lastLiked = liked.find((s) => s?.id)
  const lastPlayed = history.find((s) => s?.id)
  const named = (song) => `“${toTrack(song).title}”${artistOf(song) && ` by ${artistOf(song)}`}`

  return [
    { kind: 'mix', title: 'A playlist for me', hint: artists.length ? `Around ${artists.join(' and ')}` : 'Built from what you play and like', prompt: 'Make me a playlist I’d like' },
    lastLiked && { kind: 'liked', title: 'Like your last favourite', hint: toTrack(lastLiked).title, prompt: `Songs like ${named(lastLiked)}` },
    lastPlayed && lastPlayed.id !== lastLiked?.id && { kind: 'recent', title: 'Carry on from last time', hint: toTrack(lastPlayed).title, prompt: `Songs that go well after ${named(lastPlayed)}` },
    artists.length && { kind: 'discover', title: 'Something new for me', hint: 'Artists you haven’t played', prompt: 'Suggest songs by artists I haven’t played, that fit my taste' },
    era && { kind: 'era', title: `${era} ${language || 'songs'}`, hint: 'From your preferences', prompt: `${era} ${language || ''} songs`.replace(/\s+/g, ' ') },
    language && { kind: 'language', title: `Romantic ${language}`, hint: 'Love songs in one language', prompt: `Romantic ${language} songs` },
    { kind: 'night', title: 'Rainy night drive', hint: 'Slow, warm and easy', prompt: 'Calm songs for a rainy night drive' },
    { kind: 'workout', title: 'Workout', hint: 'High energy, no ballads', prompt: 'Something upbeat for the gym' },
  ].filter(Boolean).slice(0, 4)
}
