import { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Pause, Link2, Instagram, Check, Sparkles } from 'lucide-react'
import { Button, Cover, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { getSong } from '@/lib/api'
import { useLyrics } from './useLyrics'
import { toTrack } from './track'
import { BARS, CLIP_LENGTHS, analyseAudio, audioUrls, clipLink, clock, findHook, toBars } from './clip'

const FOUND_BY = {
  lyrics: 'Picked from the lines that repeat most',
  loudness: 'Picked from the loudest stretch',
  guess: 'A rough guess. Drag to adjust',
  start: 'The whole song fits in this length',
  you: 'Your pick',
  link: 'Shared with you',
}

/**
 * Choose a 15/30/60s part of a song, loop it, and take it elsewhere.
 * `initialStart` is set for shared links, which skip the automatic pick.
 */
export default function ClipPicker({ song, initialStart = null, initialLength = 15 }) {
  const { isPlaying, togglePlay } = usePlayer()
  const [full, setFull] = useState(song)
  const [length, setLength] = useState(CLIP_LENGTHS.includes(initialLength) ? initialLength : 15)
  const [manual, setManual] = useState(initialStart)
  const [analysis, setAnalysis] = useState({ status: 'loading', energy: null, duration: 0 })
  const [playing, setPlaying] = useState(false)
  const [head, setHead] = useState(0)
  const [copied, setCopied] = useState('')
  const audio = useRef(null)

  const track = toTrack(full)
  const urls = useMemo(() => audioUrls(full), [full])
  const lyrics = useLyrics(full)

  // Saved songs don't carry their audio address, so look it up.
  useEffect(() => {
    if (audioUrls(song).high) return undefined
    let alive = true
    getSong(String(song.id)).then((res) => {
      if (!alive) return
      if (res?.data && audioUrls(res.data).high) setFull(res.data)
      else setAnalysis({ status: 'error', energy: null, duration: 0 })
    })
    return () => { alive = false }
  }, [song])

  useEffect(() => {
    if (!urls.low) return undefined
    const abort = new AbortController()
    analyseAudio(urls.low, abort.signal)
      .then((r) => setAnalysis({ status: 'ready', ...r }))
      .catch(() => { if (!abort.signal.aborted) setAnalysis({ status: 'fallback', energy: null, duration: 0 }) })
    return () => abort.abort()
  }, [urls.low])

  const duration = analysis.duration || Number(full.duration) || 0
  const thinking = analysis.status === 'loading' || lyrics.status === 'loading'
  const hook = useMemo(
    () => findHook({ lines: lyrics.lines, synced: lyrics.synced, energy: analysis.energy, duration, length }),
    [lyrics.lines, lyrics.synced, analysis.energy, duration, length],
  )
  const maxStart = Math.max(0, duration - length)
  const start = Math.min(manual ?? (thinking ? 0 : hook.start), maxStart)
  const end = Math.min(start + length, duration || start + length)
  const bars = useMemo(() => toBars(analysis.energy), [analysis.energy])
  const line = lyrics.synced ? lyrics.lines.find((l) => l.time >= start - 0.5 && l.time < end && l.text !== '♪') : null
  const shareable = full.id && !String(full.id).startsWith('local')

  // Silence the main player while this is open.
  useEffect(() => {
    if (isPlaying && playing) togglePlay()
  }, [isPlaying, playing, togglePlay])

  // Loop the selection.
  useEffect(() => {
    const el = audio.current
    if (!playing || !el) return undefined
    if (el.currentTime < start || el.currentTime >= end) el.currentTime = start
    el.play().catch(() => setPlaying(false))
    const tick = setInterval(() => {
      if (el.currentTime >= end || el.ended || el.currentTime < start - 1) { el.currentTime = start; el.play().catch(() => {}) }
      setHead(el.currentTime)
    }, 100)
    return () => { clearInterval(tick); el.pause() }
  }, [playing, start, end])

  const toggle = () => {
    if (!playing && isPlaying) togglePlay()
    setPlaying((p) => !p)
  }

  const copy = async (text, what) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
    } catch { setCopied(what === 'ig' ? 'ig' : 'failed') }
  }

  const name = `${track.title} ${track.artist.split(',')[0]}`

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <audio ref={audio} src={urls.high || undefined} preload="metadata" />
      <div className="flex items-center gap-3">
        <Cover src={track.image} sizes="56px" alt="" className="size-14 shrink-0" />
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-sf-fg">{track.title}</p>
          <p className="truncate text-sm text-sf-fg-muted">{track.artist}</p>
        </div>
      </div>

      <div role="group" aria-label="Clip length" className="inline-flex self-start rounded-full border border-sf-border bg-sf-surface-2 p-0.5">
        {CLIP_LENGTHS.map((l) => (
          <button key={l} type="button" aria-pressed={length === l} onClick={() => setLength(l)} className={cn('h-8 cursor-pointer rounded-full px-4 text-sm font-medium tabular-nums transition-colors', FOCUS_RING, length === l ? 'bg-sf-accent text-white' : 'text-sf-fg-muted hover:text-sf-fg')}>{l}s</button>
        ))}
      </div>

      {analysis.status === 'error' ? (
        <p role="alert" className="text-sm text-sf-danger">This song's audio couldn't be loaded.</p>
      ) : (
        <div>
          <div className={cn('relative flex h-20 items-center gap-px rounded-sf-md focus-within:ring-2 focus-within:ring-sf-accent', thinking && 'animate-pulse')}>
            {bars.map((v, i) => {
              const t = (i / BARS) * duration
              const inside = !thinking && t >= start && t < end
              return <span key={i} aria-hidden="true" className={cn('min-w-0 flex-1 rounded-full', inside ? (playing && t <= head ? 'bg-sf-accent' : 'bg-sf-accent/60') : 'bg-sf-surface-3')} style={{ height: `${Math.max(v * 100, 8)}%` }} />
            })}
            {/* a native range input on top gives drag, tap and arrow keys */}
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.5}
              value={start + length / 2}
              disabled={thinking}
              aria-label="Clip position"
              aria-valuetext={`${clock(start)} to ${clock(end)}`}
              onChange={(e) => setManual(Math.round(Math.min(Math.max(Number(e.target.value) - length / 2, 0), maxStart) * 2) / 2)}
              className="absolute inset-0 size-full cursor-grab opacity-0 active:cursor-grabbing disabled:cursor-default"
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-sm font-semibold tabular-nums text-sf-fg">{thinking ? 'Finding the best part…' : `${clock(start)} – ${clock(end)}`}</span>
            {!thinking && (
              manual != null && manual !== initialStart ? (
                <button type="button" onClick={() => setManual(null)} className={cn('inline-flex cursor-pointer items-center gap-1 rounded text-sf-accent hover:underline', FOCUS_RING)}><Sparkles size={12} aria-hidden="true" /> Back to best part</button>
              ) : (
                <span className="text-sf-fg-subtle">{FOUND_BY[manual != null ? 'link' : hook.from]}</span>
              )
            )}
          </div>
          {line && <p className="mt-2 truncate text-sm italic text-sf-fg-muted">“{line.text}”</p>}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" icon={playing ? Pause : Play} onClick={toggle} disabled={thinking || !urls.high}>{playing ? 'Pause' : 'Play clip'}</Button>
        {shareable && <Button variant="secondary" icon={copied === 'link' ? Check : Link2} onClick={() => copy(clipLink(full.id, start, length), 'link')} disabled={thinking}>{copied === 'link' ? 'Link copied' : 'Copy link'}</Button>}
        <Button variant="secondary" icon={Instagram} onClick={() => { setCopied('ig'); copy(name, 'ig') }} disabled={thinking}>Use on Instagram</Button>
      </div>

      <div aria-live="polite">
        {copied === 'ig' && (
          <ol className="list-decimal space-y-1 rounded-sf-md border border-sf-border bg-sf-surface-2 py-3 pl-8 pr-4 text-sm text-sf-fg-muted">
            <li>In Instagram, open a Reel or Story and tap the music button.</li>
            <li>Paste <span className="font-semibold text-sf-fg">{name}</span> into the search.</li>
            <li>Drag the music slider to <span className="font-semibold text-sf-fg">{clock(start)}</span>.</li>
          </ol>
        )}
        {copied === 'failed' && <p className="text-sm text-sf-danger">Couldn't copy. Your browser blocked clipboard access.</p>}
      </div>
    </div>
  )
}
