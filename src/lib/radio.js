import { formatSongs, getAlbum, getArtistSongs, getPlaylist, getSong, searchPlaylists, searchSongs } from '@/lib/api'
import { isImitation } from '@/lib/isImitation'
import { readTaste } from '@/shell/taste'

// Song radio built from the catalogue alone: more from the seed's artists, its album and an editorial playlist.

/** The same recording turns up under several ids, so compare titles without the "(From …)" tail. */
const titleKey = (song) => String(song?.name || song?.title || '').toLowerCase().split(/\s*[([]| - /)[0].trim()

const artistsOf = (song) => (Array.isArray(song?.artists) ? song.artists : song?.artists?.primary || [])
const artistNames = (song) =>
  String(song?.primaryArtists || artistsOf(song).map((a) => a.name).join(',')).toLowerCase().split(',').map((n) => n.trim())

/** History, liked songs and Spotify imports don't carry artist ids, so look the song up. */
async function describe(seed) {
  if (seed.language && artistsOf(seed).some((a) => a.id)) return seed
  const id = String(seed.id || '')
  if (id && !id.startsWith('spotify:') && !id.startsWith('local')) {
    const found = await getSong(id).then((r) => r?.data).catch(() => null)
    if (found?.id) return found
  }
  const name = `${seed.name || seed.title || ''} ${String(seed.primaryArtists || '').split(',')[0]}`.trim()
  const found = name ? await searchSongs(name, 0, 1).then((r) => r?.data?.results?.[0]).catch(() => null) : null
  return found || seed
}

/** One from each list in turn, so the queue doesn't play one source in a block. */
const takeTurns = (lists) =>
  Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, i) => lists.map((l) => l[i])).flat().filter(Boolean)

const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1])

/**
 * Up to `limit` songs that follow on from `seed`. `exclude` holds songs not to repeat.
 * Returns an empty list when the catalogue has nothing to add.
 */
export async function buildRadio(seed, { limit = 20, exclude = [] } = {}) {
  if (!seed) return []
  const song = await describe(seed)
  const artists = artistsOf(song).filter((a) => a.id).slice(0, 3)
  const lead = artists[0]?.name || artistNames(song)[0]
  const language = String(song.language || '').toLowerCase()

  const sources = await Promise.allSettled([
    ...artists.map((a) => getArtistSongs(a.id).then((r) => r?.data?.songs || [])),
    song.album?.id ? getAlbum(song.album.id).then((r) => formatSongs(r?.data?.songs)) : [],
    lead
      ? searchPlaylists(`${lead} ${language}`.trim(), 0, 3).then(async (r) => {
          const id = r?.data?.results?.[0]?.id
          return id ? formatSongs((await getPlaylist(id))?.data?.songs) : []
        })
      : [],
  ])

  const avoid = readTaste().avoid.map((a) => a.toLowerCase())
  const ids = new Set([seed, song, ...exclude].map((s) => s?.id))
  const titles = new Set([seed, song, ...exclude].map(titleKey))

  const lists = sources.map((r) => shuffle(r.status === 'fulfilled' ? r.value : []))
  return takeTurns(lists).filter((s) => {
    const title = titleKey(s)
    if (!s?.id || ids.has(s.id) || titles.has(title) || isImitation(s)) return false
    if (language && s.language && s.language.toLowerCase() !== language) return false
    if (avoid.length && artistNames(s).some((n) => avoid.includes(n))) return false
    ids.add(s.id)
    titles.add(title)
    return true
  }).slice(0, limit)
}
