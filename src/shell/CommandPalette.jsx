import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { SPEEDS, speedLabel } from './playbackPresets'
import { openClip } from './clip'
import { useNavigate } from 'react-router-dom'
import {
  CornerDownLeft, Disc3, ListMusic, LogIn, LogOut, Maximize2, Moon, Music2, Pause, Play,
  Plus, Search, SkipBack, SkipForward, Sun, Download, User, Keyboard, Gauge, Scissors, Gift, SquareArrowDown,
} from 'lucide-react'
import { Cover, cn } from '@/ui'
import { useEscapeLayer } from '@/ui/useEscapeLayer'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useTheme } from '@/context/ThemeContext'
import { usePwa } from './usePwa'
import { searchSongs, searchArtists, searchAlbums } from '@/lib/api'
import { PRIMARY_NAV, SECONDARY_NAV } from './nav'
import { toTrack, coverOf } from './track'

const RECENT_KEY = 'saafy_recent_searches'
const readRecent = () => {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || [] } catch { return [] }
}
const decode = (v) => String(v || '').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&')

/** Every word typed must appear somewhere in the label or its keywords. */
const matches = (item, q) => {
  if (!q) return true
  const hay = `${item.label} ${item.keywords || ''}`.toLowerCase()
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w))
}

function Row({ item, active, id, onHover, onRun }) {
  const Icon = item.icon
  return (
    <li role="presentation">
      <button
        type="button"
        role="option"
        id={id}
        aria-selected={active}
        tabIndex={-1}
        onMouseMove={onHover}
        onClick={onRun}
        className={cn(
          'flex w-full cursor-pointer items-center gap-3 rounded-sf-md px-3 py-2 text-left sf-transition',
          active ? 'bg-sf-accent-soft text-sf-fg' : 'text-sf-fg-muted',
        )}
      >
        {item.image !== undefined ? (
          <Cover src={item.image} round={item.round} sizes="40px" className={cn('!size-9 shrink-0', !item.round && '!rounded-sf-sm')} />
        ) : (
          <span className={cn('grid size-9 shrink-0 place-items-center rounded-sf-md border border-sf-border', active ? 'border-sf-accent/30 bg-sf-accent-soft text-sf-accent' : 'bg-sf-surface-2 text-sf-fg-muted')}>
            <Icon size={16} aria-hidden="true" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-sm font-semibold', active ? 'text-sf-fg' : 'text-sf-fg')}>{item.label}</span>
          {item.hint && <span className="block truncate text-xs text-sf-fg-muted">{item.hint}</span>}
        </span>
        {item.tag && <span className="shrink-0 rounded-full bg-sf-surface-3 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sf-fg-subtle">{item.tag}</span>}
        {active && <CornerDownLeft size={14} aria-hidden="true" className="shrink-0 text-sf-fg-subtle" />}
      </button>
    </li>
  )
}

/**
 * Ctrl/Cmd+K palette: jump to a page, run an action, or find a song, artist or album.
 * Lives in the shell; `onClose` is called after every command.
 */
export function CommandPalette({ open, onClose, user, onCreatePlaylist, onImport, onSignIn, onSignOut, onShowShortcuts, onShowNews, onInstall }) {
  const navigate = useNavigate()
  const { isDark, toggleTheme } = useTheme()
  const { installed } = usePwa()
  const {
    currentSong, isPlaying, playSong, togglePlay, handleNext, handlePrevious, toggleQueue, setIsImmersiveOpen,
    playbackRate, setPlaybackRate, sleepTimerType, setSleepTimer,
  } = usePlayer()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [remote, setRemote] = useState({ q: '', songs: [], artists: [], albums: [], loading: false })
  const listRef = useRef(null)
  const uid = useId()
  useEscapeLayer(open, onClose)

  // reset every time it opens
  useEffect(() => {
    if (open) { setQuery(''); setActive(0); setRemote({ q: '', songs: [], artists: [], albums: [], loading: false }) }
  }, [open])

  // lock page scroll while open
  useEffect(() => {
    if (!open) return undefined
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])

  const q = query.trim()

  // debounced live search
  useEffect(() => {
    if (!open || q.length < 2) return undefined
    let cancelled = false
    setRemote((r) => ({ ...r, loading: true }))
    const t = setTimeout(() => {
      Promise.allSettled([searchSongs(q, 0, 6), searchArtists(q, 0, 4), searchAlbums(q, 0, 4)]).then(([s, a, b]) => {
        if (cancelled) return
        setRemote({
          q,
          loading: false,
          songs: s.status === 'fulfilled' ? s.value?.data?.results || [] : [],
          artists: a.status === 'fulfilled' ? a.value?.data?.results || [] : [],
          albums: b.status === 'fulfilled' ? b.value?.data?.results || [] : [],
        })
      })
    }, 250)
    return () => { cancelled = true; clearTimeout(t) }
  }, [q, open])

  const groups = useMemo(() => {
    const go = (to) => () => navigate(to)
    const pages = [...PRIMARY_NAV, ...SECONDARY_NAV].map((n) => ({
      id: `page-${n.to}`, label: n.label, hint: 'Go to page', icon: n.icon, run: go(n.to), keywords: 'go open page navigate',
    }))
    const actions = [
      currentSong && { id: 'a-toggle', label: isPlaying ? 'Pause' : 'Play', hint: currentSong.name ? decode(currentSong.name) : undefined, icon: isPlaying ? Pause : Play, run: togglePlay, keywords: 'play pause resume stop' },
      currentSong && { id: 'a-next', label: 'Next song', icon: SkipForward, run: handleNext, keywords: 'skip forward' },
      currentSong && { id: 'a-prev', label: 'Previous song', icon: SkipBack, run: handlePrevious, keywords: 'back restart' },
      { id: 'a-queue', label: 'Show queue', icon: ListMusic, run: toggleQueue, keywords: 'up next list' },
      currentSong && { id: 'a-full', label: 'Open full-screen player', icon: Maximize2, run: () => setIsImmersiveOpen(true), keywords: 'now playing lyrics immersive' },
      currentSong && { id: 'a-speed', label: `Playback speed: ${speedLabel(playbackRate)}`, hint: 'Cycle 0.75× · 1× · 1.25× · 1.5× · 2×', icon: Gauge, run: () => setPlaybackRate(SPEEDS[(SPEEDS.indexOf(playbackRate) + 1) % SPEEDS.length]), keywords: 'speed faster slower tempo rate' },
      sleepTimerType
        ? { id: 'a-sleep-off', label: 'Cancel sleep timer', icon: Moon, run: () => setSleepTimer(null), keywords: 'sleep timer off stop' }
        : { id: 'a-sleep', label: 'Sleep timer: 30 minutes', icon: Moon, run: () => setSleepTimer(30), keywords: 'sleep timer pause later bedtime' },
      currentSong && { id: 'a-clip', label: 'Make a clip of this song', icon: Scissors, run: () => openClip(currentSong), keywords: 'clip reel short instagram best part hook share' },
      { id: 'a-keys', label: 'Keyboard shortcuts', icon: Keyboard, run: onShowShortcuts, keywords: 'keys hotkeys help' },
      { id: 'a-news', label: "What's new", icon: Gift, run: onShowNews, keywords: 'changes changelog update version release' },
      !installed && { id: 'a-install', label: 'Install Saafy', icon: SquareArrowDown, run: onInstall, keywords: 'download app desktop phone home screen' },
      { id: 'a-theme', label: isDark ? 'Switch to light theme' : 'Switch to dark theme', icon: isDark ? Sun : Moon, run: toggleTheme, keywords: 'appearance mode dark light theme' },
      { id: 'a-create', label: 'Create playlist', icon: Plus, run: onCreatePlaylist, keywords: 'new playlist' },
      { id: 'a-import', label: 'Import from Spotify', icon: Download, run: onImport, keywords: 'spotify playlist link' },
      user
        ? { id: 'a-out', label: 'Sign out', icon: LogOut, run: onSignOut, keywords: 'log out logout account' }
        : { id: 'a-in', label: 'Sign in', icon: LogIn, run: onSignIn, keywords: 'log in login account register' },
    ].filter(Boolean)

    const out = []
    if (!q) {
      const recent = readRecent().slice(0, 4)
      if (recent.length) {
        out.push({ title: 'Recent searches', items: recent.map((r) => ({ id: `r-${r}`, label: r, icon: Search, run: go(`/search?q=${encodeURIComponent(r)}`), tag: 'Search' })) })
      }
      out.push({ title: 'Go to', items: pages })
      out.push({ title: 'Actions', items: actions })
      return out
    }

    const p = pages.filter((i) => matches(i, q))
    const a = actions.filter((i) => matches(i, q))
    if (p.length) out.push({ title: 'Go to', items: p })
    if (a.length) out.push({ title: 'Actions', items: a })

    const fresh = remote.q === q
    if (fresh && remote.songs.length) {
      out.push({
        title: 'Songs',
        items: remote.songs.map((s) => {
          const t = toTrack(s)
          return { id: `s-${s.id}`, label: t.title, hint: t.artist, image: t.image, run: () => (currentSong?.id === s.id ? togglePlay() : playSong(s, remote.songs)), tag: currentSong?.id === s.id ? 'Playing' : undefined }
        }),
      })
    }
    if (fresh && remote.artists.length) {
      out.push({
        title: 'Artists',
        items: remote.artists.map((ar) => ({ id: `ar-${ar.id}`, label: decode(ar.name), hint: 'Artist', image: coverOf(ar), round: true, run: go(`/artist/${ar.id}`) })),
      })
    }
    if (fresh && remote.albums.length) {
      out.push({
        title: 'Albums',
        items: remote.albums.map((al) => ({ id: `al-${al.id}`, label: decode(al.name), hint: decode(al.artists?.primary?.[0]?.name || al.year || 'Album'), image: coverOf(al), run: go(`/album/${al.id}`) })),
      })
    }
    out.push({
      title: 'Search',
      items: [{ id: 'q-all', label: `Search for “${q}”`, hint: 'See all results', icon: Search, run: go(`/search?q=${encodeURIComponent(q)}`) }],
    })
    return out
  }, [q, remote, currentSong, isPlaying, isDark, user, navigate, togglePlay, handleNext, handlePrevious, toggleQueue, setIsImmersiveOpen, toggleTheme, onCreatePlaylist, onImport, onSignIn, onSignOut, onShowShortcuts, onShowNews, onInstall, installed, playSong, playbackRate, setPlaybackRate, sleepTimerType, setSleepTimer])

  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups])

  // keep the highlight inside the list as results change
  useEffect(() => { setActive((a) => Math.min(a, Math.max(flat.length - 1, 0))) }, [flat.length])
  useEffect(() => { setActive(0) }, [q])

  // scroll the highlighted row into view
  useEffect(() => {
    if (!open) return
    document.getElementById(`${uid}-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open, uid])

  if (!open) return null

  const run = (item) => {
    if (!item) return
    onClose()
    // let the palette unmount first so focus and scroll-lock are restored before the action
    setTimeout(() => item.run?.(), 0)
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (flat.length ? (a + 1) % flat.length : 0)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (flat.length ? (a - 1 + flat.length) % flat.length : 0)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(Math.max(flat.length - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); run(flat[active]) }
    else if (e.key === 'Tab') { e.preventDefault() }
  }

  let index = -1
  return createPortal(
    <div className="sf-app fixed inset-0 z-[2200] flex items-start justify-center px-3 pt-[max(1rem,10dvh)] sm:px-6" onKeyDown={onKeyDown}>
      <div aria-hidden="true" className="absolute inset-0 bg-black/55 backdrop-blur-sm animate-[sf-fade_var(--sf-dur-2)_var(--sf-ease)]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="sf-dialog sf-elevated relative flex !bg-[var(--sf-surface-1)] max-h-[min(34rem,80dvh)] w-full max-w-xl flex-col overflow-hidden rounded-sf-xl animate-[sf-rise_var(--sf-dur-3)_var(--sf-ease)]"
      >
        <div className="flex items-center gap-3 border-b border-sf-border px-4">
          <Search size={18} aria-hidden="true" className="shrink-0 text-sf-accent" />
          <input
            autoFocus
            data-autofocus
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={`${uid}-list`}
            aria-activedescendant={flat.length ? `${uid}-${active}` : undefined}
            aria-label="Search songs, artists, pages and actions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search songs, artists, or type a command…"
            autoComplete="off"
            spellCheck={false}
            className="h-14 min-w-0 flex-1 bg-transparent text-base font-medium text-sf-fg outline-none placeholder:font-normal placeholder:text-sf-fg-subtle"
          />
          {remote.loading && <Disc3 size={16} aria-hidden="true" className="shrink-0 animate-spin text-sf-fg-subtle motion-reduce:animate-none" />}
          <kbd className="hidden shrink-0 rounded-md border border-sf-border bg-sf-surface-2 px-1.5 py-0.5 text-[10px] font-semibold text-sf-fg-subtle sm:inline">Esc</kbd>
        </div>

        <ul id={`${uid}-list`} ref={listRef} role="listbox" aria-label="Results" className="sf-scroll min-h-0 flex-1 overflow-y-auto p-2">
          {groups.map((g) => (
            <li key={g.title} role="presentation" className="mb-1">
              <p className="px-3 pb-1 pt-2 sf-eyebrow">{g.title}</p>
              <ul role="presentation">
                {g.items.map((item) => {
                  index += 1
                  const i = index
                  return <Row key={item.id} item={item} id={`${uid}-${i}`} active={i === active} onHover={() => active !== i && setActive(i)} onRun={() => run(item)} />
                })}
              </ul>
            </li>
          ))}
          {!flat.length && (
            <li role="presentation" className="grid place-items-center gap-2 px-6 py-10 text-center text-sm text-sf-fg-muted">
              <Music2 size={22} aria-hidden="true" />
              Nothing matches “{q}”
            </li>
          )}
        </ul>

        <div className="hidden items-center justify-between gap-4 border-t border-sf-border px-4 py-2.5 text-[11px] text-sf-fg-subtle sm:flex">
          <span className="flex items-center gap-3">
            <span><kbd className="font-semibold">↑↓</kbd> move</span>
            <span><kbd className="font-semibold">↵</kbd> select</span>
            <span><kbd className="font-semibold">Esc</kbd> close</span>
          </span>
          <span className="flex items-center gap-1.5"><User size={12} aria-hidden="true" />{user ? (user.displayName || user.username) : 'Signed out'}</span>
        </div>
      </div>
    </div>,
    document.body,
  )
}
