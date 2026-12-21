import { useMemo, useState } from 'react'

const norm = (v) => String(v || '').toLowerCase()
const titleOf = (s) => norm(s?.name || s?.title)
const artistOf = (s) => norm(s?.primaryArtists || s?.artist || s?.artists?.primary?.map?.((a) => a.name).join(' '))

export const SONG_SORTS = [
  { id: 'recent', label: 'Recently added' },
  { id: 'title', label: 'Title A–Z' },
  { id: 'artist', label: 'Artist A–Z' },
  { id: 'length', label: 'Longest first' },
]

/** Search + sort for a list of songs. Original order is kept for "recent". */
export function useSongList(songs) {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('recent')
  const list = useMemo(() => {
    const q = norm(query).trim()
    let out = q ? songs.filter((s) => `${titleOf(s)} ${artistOf(s)} ${norm(s?.album?.name || s?.album)}`.includes(q)) : songs
    if (sort === 'title') out = [...out].sort((a, b) => titleOf(a).localeCompare(titleOf(b)))
    else if (sort === 'artist') out = [...out].sort((a, b) => artistOf(a).localeCompare(artistOf(b)))
    else if (sort === 'length') out = [...out].sort((a, b) => (Number(b.duration) || 0) - (Number(a.duration) || 0))
    return out
  }, [songs, query, sort])
  return { query, setQuery, sort, setSort, list, filtered: query.trim() !== '' }
}
