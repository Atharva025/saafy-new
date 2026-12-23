import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Play, Pause, Scissors, Link2, Check, Search, SearchX, X } from 'lucide-react'
import { Cover, IconButton, Skeleton, EmptyState, Tabs, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { getThemedContent } from '@/lib/discovery'
import { searchSongs } from '@/lib/api'
import { toTrack } from '../track'
import { audioUrls, clipLink, clock, openClip } from '../clip'
import { cachedClip, findClip, withAudio } from '../clipStore'

const LENGTHS = [{ id: '15', label: '15s' }, { id: '30', label: '30s' }]
const SOURCES = [{ id: 'foryou', label: 'For you' }, { id: 'trending', label: 'Trending' }]
const PLACEHOLDER_BARS = Array.from({ length: 40 }, (_, i) => 0.25 + 0.2 * Math.abs(Math.sin(i / 2.5)))
const GRID = 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'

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

  const playLabel = `${playing ? 'Pause' : 'Play'} clip of ${track.title}`

  return (
    <li
      ref={card}
      className={cn(
        'group flex min-w-0 gap-3.5 rounded-sf-xl border p-3 sf-transition sm:flex-col sm:gap-3',
        playing ? 'border-sf-accent bg-sf-accent/10 shadow-sf-2' : 'border-sf-border bg-sf-surface-2/60 hover:bg-sf-surface-2',
      )}
    >
      {/* cover: the whole picture is the play button */}
      <button
        type="button"
        disabled={!clip}
        onClick={() => onToggle(song, clip)}
        aria-label={playLabel}
        className={cn('relative size-28 shrink-0 cursor-pointer self-start overflow-hidden rounded-sf-lg disabled:cursor-default sm:aspect-square sm:size-auto sm:w-full', FOCUS_RING)}
      >
        <Cover src={track.image} sizes="(max-width: 639px) 112px, 320px" alt="" className="!size-full sf-transition group-hover:scale-[1.03] motion-reduce:group-hover:scale-100" />
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        <span
          aria-hidden="true"
          className={cn(
            'absolute bottom-2 right-2 grid size-10 place-items-center rounded-full shadow-sf-3 sf-transition group-hover:scale-105 sm:size-12',
            playing ? 'bg-sf-accent text-white' : 'bg-white text-black',
            !clip && 'opacity-50',
          )}
        >
          {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="translate-x-px" />}
        </span>
        {clip && (
          <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white backdrop-blur-sm">
            {clock(clip.start)} – {clock(clip.start + length)}
          </span>
        )}
      </button>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div className="min-w-0">
          <p className={cn('truncate text-sm font-semibold', playing ? 'text-sf-accent' : 'text-sf-fg')}>{track.title}</p>
          <p className="truncate text-xs text-sf-fg-muted">{track.artist}</p>
        </div>

        {/* waveform: flat and pulsing until the best part has been found */}
        <div aria-hidden="true" className={cn('flex h-9 items-center gap-[2px]', !clip && !failed && 'animate-pulse motion-reduce:animate-none')}>
          {(clip?.bars || PLACEHOLDER_BARS).map((v, i, all) => (
            <span
              key={i}
              className={cn('min-w-0 flex-1 rounded-full', playing && i / all.length <= progress ? 'bg-sf-accent' : clip ? 'bg-sf-fg/25' : 'bg-sf-fg/10')}
              style={{ height: `${Math.max(v * 100, 10)}%` }}
            />
          ))}
        </div>

        <div className="flex items-center gap-0.5">
          <p className={cn('min-w-0 flex-1 truncate text-xs text-sf-fg-muted', clip?.line && 'italic')}>
            {clip ? (clip.line ? `“${clip.line}”` : 'Best part') : failed ? 'Clip unavailable' : 'Finding the best part…'}
          </p>
          <IconButton icon={Scissors} size="sm" label={`Adjust clip of ${track.title}`} disabled={!clip} onClick={() => openClip(song)} />
          <IconButton icon={copied ? Check : Link2} size="sm" label={copied ? 'Link copied' : `Copy clip link for ${track.title}`} disabled={!clip} onClick={copy} />
        </div>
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
      <header className="sf-page-head sf-page-header mb-5 phone:mb-3">
        <p className="sf-eyebrow">Best parts</p>
        <h1 className="sf-page-title mt-1.5">Clips</h1>
        <p className="mt-2 max-w-prose text-sm text-sf-fg-muted phone:hidden">The catchiest few seconds of each song. Tap a cover to preview, then trim or share it.</p>
      </header>

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div role="search" className="sf-inline-search relative w-full min-w-0 lg:flex-1">
          <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sf-fg-subtle" />
          <input
            type="search"
            value={query}
            onChange={(e) => { stop(); setQuery(e.target.value) }}
            onKeyDown={(e) => { if (e.key === 'Escape') setQuery('') }}
            placeholder="Search any song to clip"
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
        <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
          {/* typing in the search box replaces whichever list was selected */}
          {!term && <Tabs tabs={SOURCES} value={tab} onChange={(v) => { stop(); setTab(v) }} label="Which songs" />}
          <Tabs tabs={LENGTHS} value={length} onChange={(v) => { stop(); setLength(v) }} label="Clip length" />
        </div>
      </div>

      {term && <p className="-mt-2 mb-4 text-sm text-sf-fg-muted" aria-live="polite">Results for “{term}”</p>}

      {loading ? (
        <div aria-busy="true" aria-label="Loading songs" className={GRID}>
          {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-36 sm:h-80" />)}
        </div>
      ) : songs.length === 0 ? (
        <EmptyState icon={SearchX} title="No songs found">Check your connection or try another search.</EmptyState>
      ) : (
        <ul className={GRID}>
          {songs.map((s) => (
            <ClipCard key={`${s.id}:${length}`} song={s} length={Number(length)} playing={now.id === s.id} progress={now.progress} onToggle={toggle} />
          ))}
        </ul>
      )}
    </div>
  )
}
