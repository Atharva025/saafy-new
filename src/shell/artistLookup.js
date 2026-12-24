import { searchArtists } from '@/lib/api'
import { coverOf } from './track'

// Finding artists by name in the catalogue.

const plain = (name) => String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '')

/** The source often ranks another entry first, so prefer the exact name. */
function bestMatch(results = [], name) {
  return results.find((a) => plain(a.name) === plain(name)) || results.find((a) => !/[,&]| and /i.test(a.name))
}

/** Best match for each name; names that fail to load are skipped. */
export async function lookUp(entries) {
  const results = await Promise.allSettled(entries.map(([name]) => searchArtists(name, 0, 10)))
  return results.flatMap((r, i) => {
    const artist = r.status === 'fulfilled' ? bestMatch(r.value?.data?.results, entries[i][0]) : null
    return artist ? [{ ...artist, group: entries[i][1] }] : []
  })
}

export const unique = (list) => {
  const seen = new Set()
  return list.filter((a) => !seen.has(a.id) && seen.add(a.id))
}

/** The source's stock camera/microphone pictures count as no photo. */
export const photoOf = (artist) => {
  const src = coverOf(artist)
  return src?.includes('artist-default') ? '' : src
}
