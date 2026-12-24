import { isImitation } from '../lib/isImitation.js'

// What an artist really released lately. The catalogue's "latest" list is mostly old recordings repacked into new
// compilations, plus remixes by strangers, so everything here is checked before it counts as a release.
export const RELEASE_ID = /^\d{1,12}$/
const API = 'https://saafy-api.atharva070720.workers.dev'
const PAGES = 5 // of 10 songs
const DAYS = 90
const BATCH = 25
const SAMPLE = 4

const REWORK = /\b(re-?mix|lo-?fi|mash-?up|slowed|reverb|sped[ -]?up|8d|jukebox|flip|trap mix|afrobeat mix|unplugged cover|eclipsa|karaoke|medley|recreated|status|dialogues?|teaser|trailer|vocals only|non[ -]?stop|all time)\b|\b(mix|version|performance|cover)\)?$/i
const COMPILATION = /\b(hits|vibes|best of|top \d+|collection|essentials|melodies|playlist|chartbusters?|wrapped|viral|party|mix|mood|feels|feelings|songs|tracks|special)\b/i

const text = (v) => String(v || '').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&')
/** "Kasturi (From "Film")" and "Kasturi - Reprise" are both "kasturi" */
export const titleKey = (name) => text(name).toLowerCase().split(/\s*[([]|\s+-\s+/)[0].replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
const film = (name) => (text(name).match(/\(from ["“]?([^"”)]+)/i)?.[1] || '').toLowerCase().trim()

const made = (song, artistId, name) => (song.artists?.primary || []).some((a) => String(a.id) === artistId && letters(a.name) === name)

async function get(path, retry = true) {
  try {
    const res = await fetch(API + path, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(5000) })
    if (!res.ok) throw new Error(`Music API answered ${res.status}`)
    return (await res.json()).data
  } catch (err) {
    if (retry) return get(path, false)
    throw err
  }
}

const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))

/** Did this recording come out before, on something else? */
async function cameOutBefore(song) {
  const lead = song.artists?.primary?.[0]?.name || ''
  const found = await get(`/api/search/songs?query=${encodeURIComponent(`${titleKey(song.name)} ${lead}`)}&limit=40`)
  const key = titleKey(song.name)
  const names = new Set((song.artists?.primary || []).map((a) => String(a.id)))
  return (found?.results || []).some((s) => titleKey(s.name) === key && Number(s.year) < Number(song.releaseDate.slice(0, 4))
    && (s.artists?.primary || []).some((a) => names.has(String(a.id))))
}

/** For an album, a few of its songs are checked: a new album may hold one old song, a compilation holds mostly those. */
async function isReissue([first], single) {
  if (single) return cameOutBefore(first)
  const all = (await get(`/api/albums?id=${first.album.id}`))?.songs || []
  const step = Math.max(1, Math.floor(all.length / SAMPLE))
  const sample = [first, ...all.filter((s, i) => i % step === 0 && s.id !== first.id)].slice(0, SAMPLE)
  const old = await Promise.all(sample.map((s) => cameOutBefore({ ...s, releaseDate: first.releaseDate })))
  return old.filter(Boolean).length * 2 >= sample.length
}

const letters = (name) => text(name).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
/** The artist's usual name. Lookalikes ("Arjit Singh") are sometimes filed under the real artist. */
function usualName(songs, artistId) {
  const count = {}
  for (const s of songs) for (const a of s.artists?.primary || []) if (String(a.id) === artistId) count[letters(a.name)] = (count[letters(a.name)] || 0) + 1
  return Object.keys(count).sort((a, b) => count[b] - count[a])[0]
}

/** Albums and singles from the last three months, newest first: [{ id, name, date, single, image, artists, songs }]. */
export async function findReleases(artistId, now = Date.now()) {
  const pages = await Promise.allSettled(Array.from({ length: PAGES }, (_, i) =>
    get(`/api/artists/${artistId}/songs?page=${i}&sortBy=latest&sortOrder=desc`)))
  if (pages.every((p) => p.status === 'rejected')) throw pages[0].reason

  const since = new Date(now - DAYS * 864e5).toISOString().slice(0, 10)
  const today = new Date(now + 864e5).toISOString().slice(0, 10)
  const latest = [...new Map(pages.flatMap((p) => p.value?.songs || []).map((s) => [s.id, s])).values()]
  const name = usualName(latest, artistId)
  const candidates = latest.filter((s) => {
    const album = text(s.album?.name)
    const single = titleKey(album) === titleKey(s.name)
    if (!s.album?.id || Number(s.year) < Number(since.slice(0, 4)) || !made(s, artistId, name)) return false
    if (REWORK.test(text(s.name)) || REWORK.test(album) || isImitation(s)) return false
    if (!single && film(s.name) && !album.toLowerCase().includes(film(s.name))) return false // a film song on another album
    return single || !COMPILATION.test(album)
  })

  // the list has no dates, a lookup by id does
  const dated = (await Promise.all(chunks(candidates.map((s) => s.id), BATCH).map((ids) => get(`/api/songs?ids=${ids.join(',')}`)))).flat()
    .filter((s) => s?.releaseDate >= since && s.releaseDate <= today)

  const albums = new Map()
  for (const s of dated) albums.set(s.album.id, [...(albums.get(s.album.id) || []), s])

  const checked = await Promise.all([...albums.values()].map(async (songs) => {
    const [first] = songs
    const single = titleKey(first.album.name) === titleKey(first.name)
    if (await isReissue(songs, single).catch(() => true)) return null
    return {
      id: String(first.album.id),
      name: text(first.album.name),
      date: first.releaseDate,
      single,
      image: first.image?.at(-1)?.url || '',
      artists: (first.artists?.primary || []).map((a) => text(a.name)).slice(0, 4),
      titles: songs.map((s) => titleKey(s.name)),
    }
  }))

  // a song often comes out as a single and again on its album: keep one of each title
  const seen = new Set()
  const kept = checked.filter(Boolean).sort((a, b) => b.date.localeCompare(a.date) || Number(a.single) - Number(b.single)).filter((r) => {
    if (r.titles.every((t) => seen.has(t))) return false
    r.titles.forEach((t) => seen.add(t))
    return true
  })
  kept.forEach((r) => { delete r.titles })
  return kept
}
