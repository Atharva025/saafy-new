import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Play, Pause, Scissors, Link2, Check, Search, X } from 'lucide-react'
import { Cover, IconButton, Skeleton, Surface, Tabs, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { getThemedContent } from '@/lib/discovery'
import { searchSongs } from '@/lib/api'
import { toTrack } from '../track'
import { audioUrls, clipLink, clock, openClip } from '../clip'
import { cachedClip, findClip, withAudio } from '../clipStore'

const LENGTHS = [{ id: '15', label: '15s' }, { id: '30', label: '30s' }]

/** One song's clip. Its best part is worked out only once the card scrolls near. */
function ClipCard({ song, length, playing, progress, onToggle }) {
  const [state, setState] = useState(() => ({ clip: cachedClip(song.id, length), failed: false }))
  const [copied, setCopied] = useState(false)
  const card = useRef(null)
  const track = toTrack(song)
  const { clip, failed } = state

  useEffect(() => {
    if (clip || failed) return undefined
    const abort = new AbortController()
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      watch.disconnect()
      findClip(song, length, abort.signal)
        .then((c) => { if (!abort.signal.aborted) setState({ clip: c, failed: false }) })
        .catch(() => { if (!abort.signal.aborted) setState({ clip: null, failed: true }) })
    }, { rootMargin: '200px' })
    watch.observe(card.current)
    return () => { watch.disconnect(); abort.abort() }
  }, [song, length, clip, failed])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(clipLink(song.id, clip.start, length))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* clipboard blocked; the Edit dialog offers the link too */ }
  }

  return (
    <li ref={card} className={cn('flex min-w-0 flex-col gap-3 rounded-sf-xl border p-3.5', playing ? 'border-sf-accent bg-sf-accent/10' : 'border-sf-border bg-sf-surface-2/60')}>
      <div className="flex items-center gap-3">
        <Cover src={track.image} sizes="64px" alt="" className="size-16 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-sf-fg">{track.title}</p>
          <p className="truncate text-xs text-sf-fg-muted">{track.artist}</p>
          <p className="mt-1 text-xs font-medium tabular-nums text-sf-fg-subtle">
            {clip ? `${clock(clip.start)} – ${clock(clip.start + length)}` : failed ? 'Clip unavailable' : 'Finding the best part…'}
          </p>
        </div>
        <button
          type="button"
          disabled={!clip}
          onClick={() => onToggle(song, clip)}
          aria-label={`${playing ? 'Pause' : 'Play'} clip of ${track.title}`}
          className={cn('grid size-11 shrink-0 cursor-pointer place-items-center rounded-full sf-transition hover:scale-105 disabled:cursor-default disabled:opacity-40 disabled:hover:scale-100', FOCUS_RING, playing ? 'bg-sf-accent text-white' : 'bg-sf-fg text-sf-bg')}
        >
          {playing ? <Pause size={18} fill="currentColor" aria-hidden="true" /> : <Play size={18} fill="currentColor" aria-hidden="true" className="translate-x-px" />}
        </button>
      </div>

      {clip ? (
        <div aria-hidden="true" className="flex h-10 items-center gap-[2px]">
          {clip.bars.map((v, i) => (
            <span key={i} className={cn('min-w-0 flex-1 rounded-full', playing && i / clip.bars.length <= progress ? 'bg-sf-accent' : 'bg-sf-surface-3')} style={{ height: `${Math.max(v * 100, 10)}%` }} />
          ))}
        </div>
      ) : (
        <Skeleton className={cn('h-10 w-full', failed && 'opacity-30')} />
      )}

      <div className="flex items-center gap-1">
        <p className="min-w-0 flex-1 truncate text-xs italic text-sf-fg-muted">{clip?.line ? `“${clip.line}”` : ''}</p>
        <IconButton icon={Scissors} size="sm" label={`Adjust clip of ${track.title}`} disabled={!clip} onClick={() => openClip(song)} />
        <IconButton icon={copied ? Check : Link2} size="sm" label={copied ? 'Link copied' : `Copy clip link for ${track.title}`} disabled={!clip} onClick={copy} />
      </div>
    </li>
  )
}

export default function ClipsPage() {
  const { currentSong, queue = [], listeningHistory = [], isPlaying, togglePlay } = usePlayer()
  const [tab, setTab] = useState('foryou')
  const [length, setLength] = useState('15')
  const [query, setQuery] = useState('')
  const [remote, setRemote] = useState({ key: null, songs: [] })
  const [now, setNow] = useState({ id: null, progress: 0 })
  const audio = useRef(null)
  const range = useRef({ start: 0, end: 0 })
  const wanted = useRef(null)
  const { pathname } = useLocation()

  // Freeze "for you" on arrival so cards don't reshuffle while you listen.
  const pool = [currentSong, ...listeningHistory, ...queue].filter((s) => s?.id && !String(s.id).startsWith('local'))
  const [mine, setMine] = useState([])
  const unique = [...new Map(pool.map((s) => [s.id, s])).values()].slice(0, 24)
  if (!mine.length && unique.length) setMine(unique)

  const term = query.trim()
  // Typing in the search bar overrides whichever list is selected.
  const key = term ? `search:${term}` : tab === 'trending' || !mine.length ? 'trending' : null

  useEffect(() => {
    if (!key) return undefined
    let alive = true
    const timer = setTimeout(() => {
      const request = key === 'trending'
        ? getThemedContent('trending', 24).then((r) => r?.songs || [])
        : searchSongs(key.slice(7), 0, 24).then((r) => r?.data?.results || [])
      request.catch(() => []).then((songs) => { if (alive) setRemote({ key, songs }) })
    }, key === 'trending' ? 0 : 300)
    return () => { alive = false; clearTimeout(timer) }
  }, [key])

  const loading = key != null && remote.key !== key
  const songs = useMemo(() => (key ? (remote.key === key ? remote.songs : []) : mine), [key, remote, mine])

  const stop = useCallback(() => {
    wanted.current = null
    audio.current?.pause()
    setNow({ id: null, progress: 0 })
  }, [])

  // The main player and the clips never play over each other.
  useEffect(() => { if (isPlaying) stop() }, [isPlaying, stop])
  useEffect(() => {
    window.addEventListener('saafy-clip', stop)
    return () => window.removeEventListener('saafy-clip', stop)
  }, [stop])
  useEffect(() => stop, [pathname, stop])

  useEffect(() => {
    if (!now.id) return undefined
    const tick = setInterval(() => {
      const el = audio.current
      const { start, end } = range.current
      if (!el) return
      if (el.currentTime >= end || el.ended) { el.currentTime = start; el.play().catch(() => {}) }
      setNow((n) => (n.id ? { ...n, progress: (el.currentTime - start) / (end - start) } : n))
    }, 100)
    return () => clearInterval(tick)
  }, [now.id])

  const toggle = async (song, clip) => {
    if (now.id === song.id) { stop(); return }
    if (isPlaying) togglePlay()
    wanted.current = song.id
    setNow({ id: song.id, progress: 0 })
    try {
      const url = audioUrls(await withAudio(song)).high
      if (wanted.current !== song.id) return
      const el = audio.current
      range.current = { start: clip.start, end: clip.start + Number(length) }
      // The #t= fragment starts playback at the clip without waiting to seek.
      el.src = `${url}#t=${clip.start}`
      await el.play()
    } catch {
      if (wanted.current === song.id) stop()
    }
  }

  return (
    <div>
      <audio ref={audio} preload="none" />
      <header className="sf-page-header mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="sf-eyebrow">Best parts</p>
          <h1 className="sf-page-title mt-1.5">Clips</h1>
        </div>
        <Tabs tabs={LENGTHS} value={length} onChange={(v) => { stop(); setLength(v) }} label="Clip length" />
      </header>

      <div role="search" className="sf-inline-search relative mb-4 w-full max-w-2xl">
        <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sf-fg-subtle" />
        <input
          type="search"
          value={query}
          onChange={(e) => { stop(); setQuery(e.target.value) }}
          onKeyDown={(e) => { if (e.key === 'Escape') setQuery('') }}
          placeholder="Search any song or artist to clip"
          aria-label="Search a song to clip"
          className={cn(
            'sf-inline-search-input h-11 w-full rounded-full bg-transparent pl-10 pr-10 text-sm text-sf-fg placeholder:text-sf-fg-muted',
            '[&::-webkit-search-cancel-button]:hidden',
            FOCUS_RING,
          )}
        />
        {query && (
          <button
            type="button"
            onClick={() => { stop(); setQuery('') }}
            aria-label="Clear search"
            className={cn('absolute right-2.5 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-sf-fg-subtle hover:bg-sf-surface-3 hover:text-sf-fg', FOCUS_RING)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mb-6">
        {term ? (
          <p className="text-sm text-sf-fg-muted" aria-live="polite">Results for “{term}”</p>
        ) : (
          <Tabs tabs={[{ id: 'foryou', label: 'For you' }, { id: 'trending', label: 'Trending' }]} value={tab} onChange={(v) => { stop(); setTab(v) }} label="Which songs" />
        )}
      </div>

      {loading ? (
        <div aria-busy="true" aria-label="Loading songs" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-40" />)}
        </div>
      ) : songs.length === 0 ? (
        <Surface level={1} className="px-6 py-12 text-center text-sm text-sf-fg-muted">
          No songs found. Check your connection or try another search.
        </Surface>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {songs.map((s) => (
            <ClipCard key={`${s.id}:${length}`} song={s} length={Number(length)} playing={now.id === s.id} progress={now.progress} onToggle={toggle} />
          ))}
        </ul>
      )}
    </div>
  )
}
