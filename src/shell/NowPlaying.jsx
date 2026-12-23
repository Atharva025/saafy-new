import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, MotionConfig, motion as Motion } from 'framer-motion'
import {
  ChevronDown,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Heart,
  Volume2,
  Volume1,
  VolumeX,
  Search as SearchIcon,
  X,
  Mic2,
  ListMusic,
  ArrowUp,
  ArrowDown,
  Trash2,
  LocateFixed,
  Scissors,
  Sparkles,
  GripVertical,
} from 'lucide-react'
import { IconButton, Cover, Skeleton, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer, usePlayerProgress } from '@/context/PlayerContext'
import { useEscapeLayer } from '@/ui/useEscapeLayer'
import { useDragSort, useMedia, useSwipeDown } from '@/ui/touch'
import { toTrack } from './track'
import { useLyrics } from './useLyrics'
import { PlaybackOptions } from './PlaybackOptions'
import { openClip } from './clip'
import { askAbout, canAsk } from './assistantStore'

const fmt = (s) => {
  if (!Number.isFinite(s) || s < 0) return '0:00'
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}

const fmtMinutes = (secs) => {
  const min = Math.round(secs / 60)
  if (min >= 60) return `${Math.floor(min / 60)} hr ${min % 60} min`
  return `${min} min`
}

function LiveEq({ playing }) {
  return (
    <span aria-hidden="true" className="flex h-3 items-end gap-[2px]">
      {[0, 0.2, 0.4].map((delay) => (
        <span
          key={delay}
          className={cn(
            'h-full w-[2px] origin-bottom rounded-full bg-sf-accent transition-transform duration-200',
            playing ? 'animate-[sf-eq_0.9s_ease-in-out_infinite] motion-reduce:animate-none' : 'scale-y-[0.35] opacity-60',
          )}
          style={{ animationDelay: `${delay}s` }}
        />
      ))}
    </span>
  )
}

function NowPlayingSeek({ value, max, onChange, label, valueText, disabled }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <input
      type="range"
      aria-label={label}
      aria-valuetext={valueText}
      min={0}
      max={max || 1}
      step={1}
      value={Math.min(value, max || 0)}
      disabled={disabled}
      onChange={(e) => onChange?.(Number(e.target.value))}
      style={{ '--sf-fill': `${pct}%` }}
      className={cn('sf-np-seek h-5 w-full touch:h-8 cursor-pointer appearance-none bg-transparent disabled:opacity-40', FOCUS_RING)}
    />
  )
}

function NowPlayingVolume({ value, onChange, label, valueText }) {
  return (
    <input
      type="range"
      aria-label={label}
      aria-valuetext={valueText}
      min={0}
      max={100}
      step={1}
      value={value}
      onChange={(e) => onChange?.(Number(e.target.value))}
      style={{ '--sf-fill': `${value}%` }}
      className={cn('sf-np-volume h-4 w-full cursor-pointer appearance-none bg-transparent', FOCUS_RING)}
    />
  )
}

function NowPlayingTabs({ tabs, value, onChange, idPrefix }) {
  const refs = useRef({})

  const onKeyDown = (e) => {
    const i = tabs.findIndex((t) => t.id === value)
    let next = null
    if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length]
    if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length]
    if (e.key === 'Home') next = tabs[0]
    if (e.key === 'End') next = tabs[tabs.length - 1]
    if (next) {
      e.preventDefault()
      onChange(next.id)
      refs.current[next.id]?.focus()
    }
  }

  return (
    <div
      role="tablist"
      aria-label="Now playing sections"
      onKeyDown={onKeyDown}
      className="inline-flex items-center rounded-full border border-white/[0.09] bg-white/[0.05] p-0.5 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
    >
      {tabs.map((t) => {
        const selected = t.id === value
        return (
          <button
            key={t.id}
            ref={(el) => (refs.current[t.id] = el)}
            id={`${idPrefix}-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel-${t.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={cn(
              'relative z-10 flex h-7 items-center gap-1.5 rounded-full px-3.5 text-xs touch:h-10 touch:text-sm font-semibold tracking-wide cursor-pointer transition-colors duration-200 sm:px-4',
              FOCUS_RING,
              selected ? 'text-[#0a0a0a]' : 'text-[var(--np-muted)] hover:text-[var(--np-fg)]',
            )}
          >
            {selected && (
              <Motion.span
                layoutId="sf-np-active-tab"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute inset-0 -z-10 rounded-full bg-[var(--np-fg)] shadow-[0_3px_12px_rgba(0,0,0,0.4)]"
              />
            )}
            <span>{t.label}</span>
            {t.badge !== undefined && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none transition-colors',
                  selected ? 'bg-[#0a0a0a]/12 text-[#0a0a0a]/80' : 'bg-white/[0.08] text-[var(--np-muted)]',
                )}
              >
                {t.badge}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function LyricsView({ song, progress, seekTo, lyricsState, searchOpen, onCloseSearch }) {
  const { status, lines, synced, message, search } = lyricsState
  const [q, setQ] = useState('')
  const [userScrolled, setUserScrolled] = useState(false)
  const scrollContainerRef = useRef(null)
  const activeRef = useRef(null)
  const pauseTimerRef = useRef(null)

  let active = -1
  if (synced) {
    for (let i = 0; i < lines.length; i++) {
      if (progress >= lines[i].time) active = i
      else break
    }
  }

  // Reset manual scroll pause when track changes
  useEffect(() => {
    setUserScrolled(false)
    if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current)
  }, [song?.id])

  useEffect(() => () => {
    if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current)
  }, [])

  const markManualScroll = useCallback(() => {
    if (!synced) return
    setUserScrolled(true)
    if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current)
    pauseTimerRef.current = setTimeout(() => {
      setUserScrolled(false)
    }, 6000)
  }, [synced])

  const scrollToActive = useCallback((behavior = 'smooth') => {
    const container = scrollContainerRef.current
    const el = activeRef.current
    if (!container || !el) return
    const containerRect = container.getBoundingClientRect()
    const elRect = el.getBoundingClientRect()
    const targetTop =
      container.scrollTop +
      (elRect.top - containerRect.top) -
      container.clientHeight / 2 +
      elRect.height / 2
    container.scrollTo({ top: Math.max(0, targetTop), behavior })
  }, [])

  const jumpToCurrent = useCallback(() => {
    setUserScrolled(false)
    if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current)
    scrollToActive('smooth')
  }, [scrollToActive])

  useEffect(() => {
    if (!synced || userScrolled || active < 0) return
    scrollToActive('smooth')
  }, [active, synced, userScrolled, scrollToActive])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    if (!q.trim()) return
    search(q.trim())
    setUserScrolled(false)
  }

  const lineClass = (i) => {
    if (!synced) return 'text-base sm:text-lg font-medium leading-[1.6] text-[var(--np-fg)]/85'
    const base = 'sf-lyric-line text-[clamp(1.3rem,1.45vw,1.375rem)] md:text-[clamp(1.5rem,1.45vw,1.5rem)] lg:text-[clamp(1.05rem,1.45vw,1.375rem)] land:text-[1.15rem] leading-[1.38] tracking-tight'
    if (i === active) return `${base} sf-lyric-line--active font-bold`
    const dist = Math.abs(i - active)
    if (i < active) {
      return `${base} sf-lyric-line--past font-semibold ${dist === 1 ? 'sf-lyric-line--near' : ''}`
    }
    return `${base} sf-lyric-line--future font-semibold ${dist === 1 ? 'sf-lyric-line--near' : ''}`
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <AnimatePresence initial={false}>
        {searchOpen && (
          <Motion.form
            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: 'auto', marginBottom: 16 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            onSubmit={handleSearchSubmit}
            className="shrink-0 overflow-hidden"
          >
            <div className="flex items-center gap-2 rounded-2xl border border-white/[0.1] bg-white/[0.05] p-1.5 backdrop-blur-md">
              <SearchIcon size={16} className="ml-2.5 shrink-0 text-[var(--np-subtle)]" aria-hidden="true" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search lyrics manually"
                placeholder="Search different lyrics version…"
                className="h-8 touch:h-10 touch:text-base min-w-0 flex-1 bg-transparent px-1 text-sm text-[var(--np-fg)] placeholder:text-[var(--np-subtle)] focus:outline-none"
              />
              <button
                type="submit"
                className={cn(
                  'h-8 touch:h-10 rounded-full bg-[var(--np-fg)] px-3.5 text-xs font-semibold text-[#0a0a0a] cursor-pointer transition-opacity hover:opacity-90',
                  FOCUS_RING,
                )}
              >
                Search
              </button>
              <IconButton
                icon={X}
                label="Close lyrics search"
                size="sm"
                onClick={onCloseSearch}
                className="!size-8 !text-[var(--np-muted)] hover:!bg-white/10 hover:!text-[var(--np-fg)]"
              />
            </div>
          </Motion.form>
        )}
      </AnimatePresence>

      {status === 'loading' || status === 'idle' ? (
        <div className="flex flex-1 flex-col justify-center gap-6 py-8" aria-busy="true" aria-label="Loading lyrics">
          {['w-2/3', 'w-4/5', 'w-1/2', 'w-5/6', 'w-3/5', 'w-3/4'].map((w, idx) => (
            <Skeleton key={`${w}-${idx}`} className={`h-7 ${w} rounded-lg !bg-white/[0.08]`} />
          ))}
        </div>
      ) : status === 'none' ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 px-4 py-4 lg:py-10 text-center">
          <div className="grid size-14 place-items-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-[var(--np-muted)] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
            <Mic2 size={24} aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <p className="text-base font-semibold text-[var(--np-fg)]">No lyrics available</p>
            <p className="max-w-sm text-sm text-[var(--np-muted)]">{message}</p>
          </div>
          {!searchOpen && (
            <form onSubmit={handleSearchSubmit} className="flex w-full max-w-sm items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.05] p-1.5 backdrop-blur-md">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search lyrics manually"
                placeholder="Search by title or artist…"
                className="h-8 touch:h-10 touch:text-base min-w-0 flex-1 bg-transparent px-3.5 text-sm text-[var(--np-fg)] placeholder:text-[var(--np-subtle)] focus:outline-none"
              />
              <button
                type="submit"
                className={cn(
                  'inline-flex h-8 touch:h-10 items-center gap-1.5 rounded-full bg-[var(--np-fg)] px-4 text-xs font-semibold text-[#0a0a0a] cursor-pointer transition-opacity hover:opacity-90',
                  FOCUS_RING,
                )}
              >
                <SearchIcon size={13} aria-hidden="true" />
                Find
              </button>
            </form>
          )}
        </div>
      ) : (
        <div className="relative min-h-0 flex-1">
          <div
            ref={scrollContainerRef}
            onWheel={markManualScroll}
            onTouchStart={markManualScroll}
            className="sf-scroll sf-lyrics-scroll h-full overflow-y-auto pr-2 md:pr-4"
          >
            <ol
              className={cn(
                'flex flex-col',
                synced ? 'gap-3.5 pb-[min(20vh,7rem)] pt-3 lg:pt-[min(20vh,7rem)]' : 'gap-1.5 pb-12 pt-3',
              )}
              aria-label="Lyrics"
            >
              {lines.map((l, i) => {
                const isActive = i === active
                if (!synced && !l.text?.trim()) {
                  return <li key={i} aria-hidden="true" className="h-2" />
                }
                return (
                  <li key={i} ref={isActive ? activeRef : undefined}>
                    {synced ? (
                      <button
                        type="button"
                        onClick={() => {
                          setUserScrolled(false)
                          seekTo(l.time)
                        }}
                        aria-current={isActive ? 'true' : undefined}
                        className={cn(
                          'group flex w-full items-baseline justify-between gap-4 rounded-xl py-1 pr-2 text-left cursor-pointer hover:!opacity-90',
                          lineClass(i),
                          FOCUS_RING,
                        )}
                      >
                        <span className="min-w-0 flex-1">{l.text}</span>
                        <span className="shrink-0 text-[11px] font-medium tabular-nums tracking-normal text-[var(--np-subtle)] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                          {fmt(l.time)}
                        </span>
                      </button>
                    ) : /^\[.*\]$/.test(l.text.trim()) ? (
                      // "[Verse 1: Singer]" becomes a quiet label for the block below it
                      <p className="pt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--np-subtle)] first:pt-0">{l.text.trim().slice(1, -1).split(':')[0]}</p>
                    ) : (
                      <p className={lineClass(i)}>{l.text}</p>
                    )}
                  </li>
                )
              })}
            </ol>
          </div>

          <AnimatePresence>
            {userScrolled && synced && active >= 0 && (
              <Motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ duration: 0.18 }}
                className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center"
              >
                <button
                  type="button"
                  onClick={jumpToCurrent}
                  className={cn(
                    'pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#121212]/90 px-4 py-2 text-xs font-semibold text-[var(--np-fg)] shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-xl cursor-pointer transition-transform hover:scale-[1.03] hover:bg-[#1a1a1a]',
                    FOCUS_RING,
                  )}
                >
                  <LocateFixed size={14} className="text-sf-accent" aria-hidden="true" />
                  <span>Sync to current line</span>
                </button>
              </Motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}

function UpNextView({ currentTrack, isPlaying, queue, playSong, reorderQueue, removeFromQueue }) {
  const move = (from, to) => {
    if (to >= 0 && to < queue.length && from !== to) reorderQueue?.(from, to)
  }
  const { dragging, row, handle } = useDragSort(queue.length, move)

  return (
    <div className="sf-scroll min-h-0 flex-1 overscroll-contain overflow-y-auto pr-1 md:pr-3">
      {currentTrack && (
        <div className="mb-4 max-lg:hidden">
          <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--np-subtle)]">
            Playing now
          </p>
          <div className="flex items-center gap-3 rounded-xl border border-white/[0.1] bg-white/[0.05] p-2 pr-3.5 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
            <Cover src={currentTrack.image} framed className="size-10 shrink-0 !rounded-lg" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <LiveEq playing={isPlaying} />
                <p className="truncate text-[13px] font-semibold text-sf-accent">{currentTrack.title}</p>
              </div>
              <p className="mt-0.5 truncate text-xs text-[var(--np-muted)]">{currentTrack.artist}</p>
            </div>
            <span className="text-xs font-medium tabular-nums text-[var(--np-subtle)]">
              {fmt(currentTrack.duration)}
            </span>
          </div>
        </div>
      )}

      <div>
        <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--np-subtle)] max-lg:hidden">
          Up next
        </p>
        {!queue.length ? (
          <div className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.02] px-6 py-10 text-center">
            <ListMusic size={26} className="text-[var(--np-subtle)]" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-[var(--np-fg)]">Your queue is empty</p>
              <p className="text-xs text-[var(--np-muted)]">Add tracks from anywhere in Saafy to line them up next.</p>
            </div>
          </div>
        ) : (
          <ol className="space-y-1 pb-8">
            {queue.map((s, i) => {
              const t = toTrack(s)
              return (
                <li
                  key={`${s.id}-${i}`}
                  style={row(i)}
                  className={cn('group flex items-center gap-2 rounded-xl p-1.5 pr-2.5 hover:bg-white/[0.06] touch:gap-0 touch:p-0 touch:hover:bg-transparent', dragging === i && '!bg-[#242428] shadow-sf-3')}
                >
                  <button
                    type="button"
                    onClick={() => playSong(s, queue)}
                    aria-label={`Play ${t.title} by ${t.artist}`}
                    className={cn('flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 text-left cursor-pointer', FOCUS_RING)}
                  >
                    <span className="hidden w-6 shrink-0 touch:!hidden text-center text-xs font-medium tabular-nums text-[var(--np-subtle)] sm:inline-block">
                      <span className="group-hover:hidden">{String(i + 1).padStart(2, '0')}</span>
                      <Play size={13} className="mx-auto hidden fill-current text-[var(--np-fg)] group-hover:block" aria-hidden="true" />
                    </span>
                    <div className="relative shrink-0">
                      <Cover src={t.image} framed className="size-10 !rounded-lg touch:size-12" />
                      <span className="absolute inset-0 grid place-items-center rounded-lg bg-black/50 opacity-0 transition-opacity group-hover:opacity-100 sm:hidden">
                        <Play size={14} className="fill-current text-white" aria-hidden="true" />
                      </span>
                    </div>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-[var(--np-fg)]">{t.title}</span>
                      <span className="block truncate text-xs text-[var(--np-muted)]">{t.artist}</span>
                    </span>
                  </button>

                  <span className="text-xs tabular-nums text-[var(--np-subtle)] group-hover:hidden group-focus-within:hidden touch:hidden">
                    {fmt(t.duration)}
                  </span>

                  <span className="hidden items-center gap-0.5 group-hover:flex group-focus-within:flex touch:flex">
                    {reorderQueue && (
                      <>
                        <IconButton
                          icon={ArrowUp}
                          size="sm"
                          label={`Move ${t.title} up`}
                          onClick={() => move(i, i - 1)}
                          disabled={i === 0}
                          className="!size-7 touch:hidden !text-[var(--np-muted)] hover:!bg-white/10 hover:!text-[var(--np-fg)]"
                        />
                        <IconButton
                          icon={ArrowDown}
                          size="sm"
                          label={`Move ${t.title} down`}
                          onClick={() => move(i, i + 1)}
                          disabled={i === queue.length - 1}
                          className="!size-7 touch:hidden !text-[var(--np-muted)] hover:!bg-white/10 hover:!text-[var(--np-fg)]"
                        />
                      </>
                    )}
                    {removeFromQueue && (
                      <IconButton
                        icon={X}
                        size="sm"
                        label={`Remove ${t.title} from queue`}
                        onClick={() => removeFromQueue(i)}
                        className="!size-7 !text-[var(--np-muted)] hover:!bg-white/10 hover:!text-[var(--np-fg)]"
                      />
                    )}
                  </span>
                  <span {...handle(i)} aria-hidden="true" className="grid h-11 w-6 shrink-0 cursor-grab place-items-center text-[var(--np-subtle)] active:cursor-grabbing touch:w-11">
                    <GripVertical size={18} />
                  </span>
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </div>
  )
}

/** Lyrics / Up next switches under the controls, for screens that show one thing at a time. */
function ViewButton({ icon: Icon, on, onClick, children }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn('inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors', FOCUS_RING, on ? 'bg-[var(--np-fg)] text-[#0a0a0a]' : 'bg-white/[0.08] text-[var(--np-fg)]')}>
      <Icon size={18} aria-hidden="true" />
      {children}
    </button>
  )
}

/**
 * Full-screen Now Playing. Desktops and iPads on their side show artwork + controls beside lyrics / queue.
 * Everything narrower shows one thing at a time above the controls: artwork, lyrics or the queue.
 * Layout lives in tokens.css (.sf-np-*). Pull the artwork or the top bar down to close.
 */
export default function NowPlaying({ isOpen, onClose }) {
  const {
    currentSong,
    isPlaying,
   
    duration,
    volume,
    shuffleMode,
    repeatMode,
    likedSongIds,
    queue,
    togglePlay,
    handleNext,
    handlePrevious,
    seekTo,
    setVolume,
    toggleShuffle,
    toggleRepeat,
    toggleLikeSong,
    playSong,
    reorderQueue,
    removeFromQueue,
    clearQueue,
  } = usePlayer()
  const progress = usePlayerProgress()

  const wide = useMedia('(min-width: 1100px) and (min-height: 520.02px)')
  const [wideTab, setWideTab] = useState('lyrics')
  const [view, setView] = useState('art') // narrower screens: 'art' | 'lyrics' | 'queue'
  const tab = wide ? wideTab : view
  const flip = (id) => { setView((v) => (v === id ? 'art' : id)); setSearchOpen(false) }
  const root = useRef(null)
  const grab = useSwipeDown(onClose, root)
  const [showRemaining, setShowRemaining] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const closeRef = useRef(null)
  const idPrefix = useId()

  useEscapeLayer(isOpen && !!currentSong, onClose)
  const lyricsState = useLyrics(currentSong, isOpen && !!currentSong)

  useEffect(() => {
    setSearchOpen(false)
  }, [currentSong?.id])

  useEffect(() => {
    if (!isOpen) return undefined
    const prevFocus = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.setAttribute('data-now-playing', '')
    const app = document.getElementById('root')
    app?.setAttribute('inert', '')
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = prevOverflow
      document.documentElement.removeAttribute('data-now-playing')
      app?.removeAttribute('inert')
      prevFocus?.focus?.()
    }
  }, [isOpen, onClose])

  if (!isOpen || !currentSong) return null

  const track = toTrack(currentSong)
  // `Song (From "Film")` reads better as the song, with the film on its own line
  const [, songName, film] = track.title.match(/^(.+?)\s*[([]from\s+["“']?(.+?)["”']?[)\]]$/i) || [null, track.title, '']
  const liked = !!(likedSongIds?.has ? likedSongIds.has(track.id) : likedSongIds?.includes?.(track.id))
  const RepeatIcon = repeatMode === 'one' ? Repeat1 : Repeat
  const repeatOn = repeatMode && repeatMode !== 'none' && repeatMode !== 'off'
  const volPct = Math.round((volume ?? 1) * 100)
  const VolIcon = volPct === 0 ? VolumeX : volPct < 50 ? Volume1 : Volume2
  const upNext = Array.isArray(queue) ? queue : []
  const queueTotalSecs = upNext.reduce((acc, s) => acc + (Number(s?.duration) || 0), 0)
  const safeProgress = Math.min(progress || 0, duration || 0)
  const remaining = Math.max(0, (duration || 0) - safeProgress)

  const chromeBtn = '!text-[var(--np-muted)] hover:!bg-white/10 hover:!text-[var(--np-fg)]'
  const chromeBtnOn = '!bg-white/[0.08] !text-[var(--np-fg)] hover:!bg-white/[0.14]'

  const panel = (
    <section
      aria-label="Lyrics and queue"
      className="sf-np-panel mx-auto flex min-h-0 w-full max-w-[34rem] flex-col lg:max-w-none lg:py-2"
    >
      {/* Segmented tabs + contextual toolbar */}
      <div className="mb-3 flex min-h-11 shrink-0 flex-wrap land:mb-0 items-center justify-between gap-3">
        {wide ? (
          <NowPlayingTabs
            idPrefix={idPrefix}
            tabs={[
              { id: 'lyrics', label: 'Lyrics' },
              { id: 'queue', label: 'Up next', badge: upNext.length > 0 ? upNext.length : undefined },
            ]}
            value={tab}
            onChange={setWideTab}
          />
        ) : (
          <h3 className="text-base font-semibold text-[var(--np-fg)]">{tab === 'queue' ? 'Up next' : 'Lyrics'}</h3>
        )}
        <div className="flex items-center gap-2">
          {tab === 'lyrics' && lyricsState.status === 'ready' && !lyricsState.synced && (
            <span className="text-xs text-[var(--np-subtle)]">Not synced</span>
          )}
          {tab === 'lyrics' ? (
            <>
              <IconButton
                icon={SearchIcon}
                label={searchOpen ? 'Hide lyrics search' : 'Search different lyrics'}
                size="sm"
                active={searchOpen}
                onClick={() => setSearchOpen((v) => !v)}
                className={searchOpen ? chromeBtnOn : chromeBtn}
              />
            </>
          ) : (
            upNext.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="hidden text-xs font-medium text-[var(--np-subtle)] sm:inline">
                  {upNext.length} {upNext.length === 1 ? 'track' : 'tracks'} · {fmtMinutes(queueTotalSecs)}
                </span>
                {clearQueue && (
                  <button
                    type="button"
                    onClick={clearQueue}
                    className={cn(
                      'inline-flex h-7 touch:h-10 touch:px-4 touch:text-sm items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 text-xs font-medium text-[var(--np-muted)] cursor-pointer transition-colors hover:bg-white/[0.1] hover:text-[var(--np-fg)]',
                      FOCUS_RING,
                    )}
                  >
                    <Trash2 size={12} aria-hidden="true" />
                    Clear
                  </button>
                )}
              </div>
            )
          )}
        </div>
      </div>
      {/* Active panel */}
      <div
        id={`${idPrefix}-panel-${tab}`}
        role={wide ? 'tabpanel' : undefined}
        aria-labelledby={wide ? `${idPrefix}-tab-${tab}` : undefined}
        className="flex min-h-0 flex-1 flex-col"
      >
        {tab === 'lyrics' ? (
          <LyricsView
            song={currentSong}
            progress={progress || 0}
            seekTo={seekTo}
            lyricsState={lyricsState}
            searchOpen={searchOpen}
            onCloseSearch={() => setSearchOpen(false)}
          />
        ) : (
          <UpNextView
            currentTrack={track}
            isPlaying={isPlaying}
            queue={upNext}
            playSong={playSong}
            reorderQueue={reorderQueue}
            removeFromQueue={removeFromQueue}
          />
        )}
      </div>
    </section>
  )

  return createPortal(
    <MotionConfig reducedMotion="user">
      <div
        ref={root}
        role="dialog"
        aria-modal="true"
        aria-label="Now playing"
        className="sf-now-playing sf-app fixed inset-0 z-[2000] flex flex-col overflow-clip bg-[#050505] animate-[sf-rise_var(--sf-dur-3)_var(--sf-ease)]"
      >
        {/* Layered ambient backdrop — isolated in overflow-clip so scale-125 can never create scrollable overflow */}
        <div className="pointer-events-none absolute inset-0 overflow-clip" aria-hidden="true">
          <div className="absolute inset-0 bg-[#050505]" />
          {track.image && (
            <div
              className="absolute inset-0 bg-cover bg-center opacity-[0.34] saturate-[1.35] blur-[96px] scale-125 transition-[background-image] duration-700"
              style={{ backgroundImage: `url("${track.image}")` }}
            />
          )}
          <div className="absolute inset-0 bg-[#050505]/84" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_24%_48%,transparent_0%,rgba(5,5,5,0.68)_52%,rgba(5,5,5,0.94)_100%)]" />
        </div>

        <header {...grab} className="relative z-20 mx-auto mt-[env(safe-area-inset-top)] flex h-14 w-full max-w-[1120px] shrink-0 items-center px-2 md:px-6 lg:h-16 land:h-12 land:px-[max(1rem,env(safe-area-inset-left))]">
          <IconButton ref={closeRef} icon={ChevronDown} iconSize={26} label="Close now playing" onClick={onClose} className={chromeBtn} />
          <div className="ml-auto flex items-center gap-1">
            <IconButton icon={Scissors} size="sm" label="Make a clip" onClick={() => openClip(currentSong)} className={chromeBtn} />
            {canAsk(currentSong) && <IconButton icon={Sparkles} size="sm" label="Ask about this song" onClick={() => askAbout(currentSong)} className={chromeBtn} />}
            <PlaybackOptions below className="shrink-0" />
          </div>
        </header>

        <div className="sf-np-stage relative z-10 mx-auto min-h-0 w-full max-w-[1120px] flex-1 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-10 lg:px-8 lg:pb-8 land:pb-[max(0.5rem,env(safe-area-inset-bottom))] land:pl-[max(1.5rem,env(safe-area-inset-left))] land:pr-[max(1.5rem,env(safe-area-inset-right))]">
          {wide || view === 'art' ? (
            <div {...grab} className="sf-np-art">
              <div className="sf-np-cover relative">
                {track.image && (
                  <div
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute -inset-3 rounded-3xl bg-cover bg-center blur-2xl transition-opacity duration-500',
                      isPlaying ? 'opacity-30' : 'opacity-15',
                    )}
                    style={{ backgroundImage: `url("${track.image}")` }}
                  />
                )}
                <div
                  className={cn(
                    'relative overflow-hidden rounded-xl phone:rounded-2xl ring-1 ring-white/[0.14] shadow-[0_24px_64px_-12px_rgba(0,0,0,0.9)] transition-all duration-500 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transform-none',
                    isPlaying ? 'scale-100 opacity-100' : 'scale-[0.96] opacity-90',
                  )}
                >
                  <Cover
                    src={track.image}
                    alt={`${track.title} cover`}
                    priority
                    sizes="(min-width: 1100px) 400px, 90vw"
                    className="aspect-square w-full !rounded-none"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-b from-white/[0.1] via-transparent to-black/20"
                  />
                </div>
              </div>
            </div>
          ) : panel}

          <section aria-label="Player" className="sf-np-console mx-auto w-full max-w-[34rem] pt-6 land:pt-0">
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <h2 title={track.title} className="line-clamp-2 text-[1.375rem] font-bold leading-snug tracking-tight text-[var(--np-fg)] sm:text-2xl land:line-clamp-1 land:text-lg">
                  {songName}
                </h2>
                {film && <p className="mt-1 truncate text-[13px] text-[var(--np-subtle)] land:hidden">From {film}</p>}
                <p className="mt-1 truncate text-sm touch:text-base text-[var(--np-muted)]">
                  {track.artistHref ? (
                    <a href={track.artistHref} onClick={onClose} className="hover:text-[var(--np-fg)] hover:underline touch:-my-2.5 touch:inline-block touch:max-w-full touch:truncate touch:py-2.5 touch:align-top">
                      {track.artist}
                    </a>
                  ) : (
                    track.artist
                  )}
                </p>
              </div>
              <IconButton
                icon={Heart}
                iconSize={wide ? undefined : 24}
                label={liked ? 'Remove from liked songs' : 'Add to liked songs'}
                active={liked}
                size="sm"
                onClick={() => toggleLikeSong?.(currentSong)}
                className={cn(
                  'mt-0.5 !size-8 border border-transparent transition-transform active:scale-90',
                  liked
                    ? '!text-sf-accent hover:!bg-sf-accent-soft [&_svg]:fill-current'
                    : cn(chromeBtn, 'hover:border-white/[0.08]'),
                )}
              />
            </div>
            {/* Seek scrubber */}
            <div className="mt-5 touch:mt-3 land:!mt-0">
              <NowPlayingSeek
                value={safeProgress}
                max={duration || 1}
                onChange={seekTo}
                label="Seek"
                valueText={`${fmt(progress)} of ${fmt(duration)}`}
                disabled={!duration}
              />
              <div className="mt-0.5 flex items-center justify-between text-[11px] font-medium touch:text-xs tabular-nums text-[var(--np-subtle)]">
                <span>{fmt(progress)}</span>
                <button
                  type="button"
                  onClick={() => setShowRemaining((v) => !v)}
                  aria-label={showRemaining ? 'Show total duration' : 'Show remaining time'}
                  className={cn('cursor-pointer rounded px-1 py-0.5 touch:-my-2.5 touch:-mr-3 touch:px-3 touch:py-3 transition-colors hover:text-[var(--np-muted)]', FOCUS_RING)}
                >
                  {showRemaining && duration ? `-${fmt(remaining)}` : fmt(duration)}
                </button>
              </div>
            </div>
            {/* Transport deck */}
            <div className="mt-3 flex items-center justify-between lg:justify-center lg:gap-2.5 md:justify-evenly land:mt-0">
              <div className="relative flex flex-col items-center">
                <IconButton
                  icon={Shuffle}
                  iconSize={wide ? 16 : 22}
                  label="Shuffle"
                  size="sm"
                  active={!!shuffleMode}
                  onClick={toggleShuffle}
                  className={cn('!size-9', shuffleMode ? chromeBtnOn : chromeBtn)}
                />
                {shuffleMode && (
                  <span aria-hidden="true" className="absolute -bottom-0.5 size-1 rounded-full bg-sf-accent" />
                )}
              </div>
              <IconButton
                icon={SkipBack}
                iconSize={wide ? 20 : 30}
                label="Previous"
                onClick={handlePrevious}
                className={cn('!size-9 [&_svg]:fill-current', wide ? chromeBtn : '!size-14 !text-[var(--np-fg)]')}
              />
              <IconButton
                icon={isPlaying ? Pause : Play}
                iconSize={wide ? 20 : 30}
                label={isPlaying ? 'Pause' : 'Play'}
                solid
                onClick={togglePlay}
                className="!size-12 max-lg:!size-17 land:!size-14 [&_svg]:fill-current !bg-[var(--np-fg)] !text-[#0a0a0a] !shadow-[0_10px_28px_rgba(0,0,0,0.55),0_0_0_1px_rgba(255,255,255,0.2)] hover:!scale-[1.05]"
              />
              <IconButton
                icon={SkipForward}
                iconSize={wide ? 20 : 30}
                label="Next"
                onClick={handleNext}
                className={cn('!size-9 [&_svg]:fill-current', wide ? chromeBtn : '!size-14 !text-[var(--np-fg)]')}
              />
              <div className="relative flex flex-col items-center">
                <IconButton
                  icon={RepeatIcon}
                  iconSize={wide ? 16 : 22}
                  label="Repeat"
                  size="sm"
                  active={repeatOn}
                  onClick={toggleRepeat}
                  className={cn('!size-9', repeatOn ? chromeBtnOn : chromeBtn)}
                />
                {repeatOn && (
                  <span aria-hidden="true" className="absolute -bottom-0.5 size-1 rounded-full bg-sf-accent" />
                )}
              </div>
            </div>
            <div className="mt-4 flex items-center gap-3 touch:hidden land:hidden">
              <IconButton icon={VolIcon} size="sm" label={volume === 0 ? 'Unmute' : 'Mute'} onClick={() => setVolume(volume === 0 ? 0.7 : 0)} className={chromeBtn} />
              <div className="min-w-0 flex-1">
                <NowPlayingVolume value={volPct} onChange={(v) => setVolume(v / 100)} label="Volume" valueText={`${volPct} percent`} />
              </div>
            </div>
            {!wide && (
              <div role="group" aria-label="Show" className="mt-4 flex gap-2 land:mt-1">
                <ViewButton icon={Mic2} on={view === 'lyrics'} onClick={() => flip('lyrics')}>Lyrics</ViewButton>
                <ViewButton icon={ListMusic} on={view === 'queue'} onClick={() => flip('queue')}>Up next</ViewButton>
              </div>
            )}
          </section>

          {wide && panel}
        </div>
      </div>
    </MotionConfig>,
    document.body,
  )
}
