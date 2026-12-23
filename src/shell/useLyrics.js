import { useCallback, useEffect, useRef, useState } from 'react'
import { Client, parseLocalLyrics } from 'lrclib-api'

const client = new Client()

const cleanTrackName = (name) =>
  String(name || '')
    .replace(/\((from|with|feat\.|ft\.|lofi|remix|acoustic|live|reprise)[^)]*\)/gi, '')
    .replace(/\[(from|feat\.|ft\.|lofi|remix)[^\]]*\]/gi, '')
    .replace(/\s+-\s+(from\s+.*|single)$/gi, '')
    .trim()

const firstArtist = (s) => String(s || '').split(/[,;&]|\band\b/i)[0].trim()

/** Time-synced first, as long as it's the same cut of the song; plain lyrics otherwise. */
const pick = (results, seconds = 0) =>
  results?.find((r) => r.syncedLyrics && (!seconds || Math.abs(r.duration - seconds) <= 4)) ||
  results?.find((r) => !r.instrumental && (r.syncedLyrics || r.plainLyrics)) ||
  results?.[0]

// Plain lyrics often carry the source site's title line, e.g. `... "Song" Lyrics]`.
const isHeading = (text) => /(lyrics|के बोल)\s*\]?$/i.test(text.trim())

function toLines(match) {
  if (!match || match.instrumental) return { instrumental: !!match?.instrumental, lines: [], synced: false }
  if (match.syncedLyrics) {
    const parsed = parseLocalLyrics(match.syncedLyrics)?.synced
    if (parsed?.length) return { lines: parsed.map((l) => ({ time: l.startTime, text: l.text || '♪' })), synced: true }
  }
  if (match.plainLyrics) {
    const parsed = parseLocalLyrics(match.plainLyrics)?.unsynced
    if (parsed?.length) {
      const lines = parsed.map((l) => ({ time: 0, text: l.text || '' }))
      if (isHeading(lines[0].text)) lines.shift()
      return { lines, synced: false }
    }
  }
  return { lines: [], synced: false }
}

/** Look a song up on LRCLIB and return its parsed lines. */
export async function fetchLyrics(song, customQuery) {
  if (customQuery) return toLines(pick(await client.searchLyrics({ query: customQuery })))
  const title = cleanTrackName(song.name || song.title)
  const artists = song.primaryArtists || song.artist || ''
  const dur = Number(song.duration) || 0
  const base = { track_name: title, ...(dur > 0 && { duration: Math.round(dur * 1000) }) }
  let results = await client.searchLyrics({ ...base, artist_name: artists })
  if (!results?.length && firstArtist(artists) && firstArtist(artists) !== artists) {
    results = await client.searchLyrics({ ...base, artist_name: firstArtist(artists) })
  }
  if (!results?.length) results = await client.searchLyrics({ query: title })
  return toLines(pick(results, dur))
}

/** Fetch lyrics from LRCLIB for a song; refetches when the song changes. */
export function useLyrics(song, enabled = true) {
  const [state, setState] = useState({ status: 'idle', lines: [], synced: false, message: '' })
  const token = useRef(0)

  const load = useCallback(async (customQuery) => {
    if (!song) return
    const mine = ++token.current
    setState({ status: 'loading', lines: [], synced: false, message: '' })
    try {
      const parsed = await fetchLyrics(song, customQuery)
      if (mine !== token.current) return
      if (parsed.instrumental) setState({ status: 'none', lines: [], synced: false, message: 'Instrumental track. No lyrics.' })
      else if (!parsed.lines.length) setState({ status: 'none', lines: [], synced: false, message: 'No lyrics found for this song.' })
      else setState({ status: 'ready', ...parsed, message: '' })
    } catch {
      if (mine === token.current) setState({ status: 'none', lines: [], synced: false, message: 'Could not load lyrics. Check your connection.' })
    }
  }, [song])

  const songId = song?.id
  useEffect(() => {
    if (!enabled || !songId) return undefined
    load()
    return () => { token.current++ } // eslint-disable-line react-hooks/exhaustive-deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songId, enabled])

  return { ...state, search: load }
}
