import { useEffect, useState } from 'react'
import { searchSongs } from '@/lib/api'
import { isImitation } from '@/lib/isImitation'
import { toTrack } from '../track'

// A song is only featured if it's really by one of these, which keeps parodies and covers off the front door.
const ARTISTS = ['Arijit Singh', 'Shreya Ghoshal', 'Pritam', 'AP Dhillon', 'Dua Lipa', 'The Weeknd', 'Ed Sheeran', 'Diljit Dosanjh']
const SLIDES = 5
const plain = (text) => String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '')
const HOLD_MS = 5000

/** A few well-known songs with artwork, one per artist, to feature beside the form. */
export function useShowcase(open) {
  const [songs, setSongs] = useState([])
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (!open || songs.length) return undefined
    let cancelled = false
    const picks = [...ARTISTS].sort(() => Math.random() - 0.5).slice(0, SLIDES)
    Promise.allSettled(picks.map((artist) =>
      searchSongs(artist, 0, 10).then((r) => (r?.data?.results || [])
        .filter((s) => !isImitation(s))
        .map(toTrack)
        .find((t) => t.image && plain(t.artist).includes(plain(artist)))),
    )).then((results) => {
      if (cancelled) return
      const found = results.map((r) => r.value).filter(Boolean)
      setSongs([...new Map(found.map((t) => [t.image, t])).values()])
    })
    return () => { cancelled = true }
  }, [open, songs.length])

  useEffect(() => {
    if (!open || songs.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const timer = setInterval(() => setIndex((i) => (i + 1) % songs.length), HOLD_MS)
    return () => clearInterval(timer)
  }, [open, songs.length])

  return { songs, index: songs.length ? index % songs.length : 0, setIndex }
}
