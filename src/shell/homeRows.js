import { useEffect, useRef, useState } from 'react'
import { getSongSuggestions, searchSongs } from '@/lib/api'
import { isImitation } from '@/lib/isImitation'
import { isAvoided } from '@/backend/preferences.js'
import { topArtists } from './assistant/forYou'
import { toTrack } from './track'

// Home rows built from the taste profile and listening. Ordinary catalogue searches, no model.

const ROW = 14

/** Drops copies, repeats of the same recording and anyone on the never-suggest list. */
function tidy(songs, avoid, skip = new Set()) {
  const seen = new Set()
  return songs.filter((s) => {
    const title = toTrack(s).title.toLowerCase()
    if (!s?.id || skip.has(s.id) || seen.has(title) || isImitation(s) || isAvoided(s, avoid)) return false
    seen.add(title)
    return true
  }).slice(0, ROW)
}

const find = (query, count = 20) => searchSongs(query, 0, count).then((r) => r?.data?.results || []).catch(() => [])

// The catalogue dates a song by the album it sits in, so old hits repacked this year look new.
const COMPILATION = /\b(hits|vibes|special|best|day|collection|diaries|melodies|20\d\d)\b/i
const isNew = (song, year) =>
  Number(song.year) >= year - 1 &&
  !COMPILATION.test(typeof song.album === 'string' ? song.album : song.album?.name || '') &&
  Number(song.playCount || 0) < 50_000_000

/** One from each list in turn, so no single artist takes the row. */
const takeTurns = (lists) =>
  Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, i) => lists.map((l) => l[i])).flat().filter(Boolean)

export function useHomeRows(taste, history, liked) {
  const [rows, setRows] = useState({ artists: null, fresh: [], because: null })

  // What they play counts first; the setup answers fill the rest.
  const played = topArtists(history, liked, 6).filter((a) => a.count > 1).map((a) => a.name)
  const artists = [...new Set([...played.slice(0, 3), ...taste.artists])]
    .filter((name) => !taste.avoid.some((a) => a.toLowerCase() === name.toLowerCase()))
    .slice(0, 5)
  const languages = taste.languages.slice(0, 2)
  const key = JSON.stringify([artists, languages, taste.avoid])

  // Picked once per visit, so the row doesn't change under you each time a song starts.
  const seed = useRef(null)
  seed.current ||= liked.find((s) => s?.id) || history.find((s) => s?.id && !String(s.id).startsWith('local')) || null
  const seedId = seed.current?.id

  useEffect(() => {
    let alive = true
    const put = (patch) => alive && setRows((r) => ({ ...r, ...patch }))

    if (artists.length) {
      Promise.all(artists.map((a) => find(a, 8))).then((lists) => put({ artists: { names: artists, songs: tidy(takeTurns(lists), taste.avoid) } }))
    } else put({ artists: null })

    const year = new Date().getFullYear()
    Promise.all(languages.map(async (language) => {
      const found = await find(`new ${language} songs ${year}`, 40)
      const songs = found.filter((s) => isNew(s, year) && String(s.language).toLowerCase() === language.toLowerCase())
      return { language, songs: tidy(songs.sort((a, b) => Number(b.year) - Number(a.year)), taste.avoid) }
    })).then((fresh) => put({ fresh: fresh.filter((f) => f.songs.length >= 4) }))

    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    if (!seedId) return undefined
    let alive = true
    const heard = new Set([...history, ...liked].map((s) => s?.id))
    getSongSuggestions(seedId, 30)
      .then((r) => alive && setRows((x) => ({ ...x, because: { title: toTrack(seed.current).title, songs: tidy(r?.data || [], taste.avoid, heard) } })))
      .catch(() => {})
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedId, key])

  return rows
}
