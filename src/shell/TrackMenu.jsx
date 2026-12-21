import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { MoreHorizontal, CornerDownRight, ListPlus, Radio, FolderPlus, Mic2, Disc3, Link2, ChevronLeft, Plus, Sparkles } from 'lucide-react'
import { IconButton, cn, FOCUS_RING } from '@/ui'
import { useEscapeLayer } from '@/ui/useEscapeLayer'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { useShell } from './shellContext'
import { toTrack } from './track'
import { askAbout, canAsk } from './assistantStore'

const WIDTH = 236

function Item({ icon: Icon, children, onClick }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={cn('flex w-full cursor-pointer items-center gap-3 rounded-sf-sm px-3 py-2 text-left text-sm font-semibold text-sf-fg hover:bg-sf-surface-3', FOCUS_RING)}>
      <Icon size={16} aria-hidden="true" className="shrink-0 text-sf-fg-muted" />
      <span className="truncate">{children}</span>
    </button>
  )
}

/** Actions for one song: queue, radio, playlists, navigation, link. */
export default function TrackMenu({ song, className }) {
  const [at, setAt] = useState(null)
  const [picking, setPicking] = useState(false)
  const panel = useRef(null)
  const navigate = useNavigate()
  const toast = useToast()
  const { user, openAuth, openCreate } = useShell()
  const { queue = [], playlists = [], addToQueue, reorderQueue, startRadio, addSongToPlaylist } = usePlayer()
  const track = toTrack(song)
  const open = !!at

  const close = () => { setAt(null); setPicking(false) }
  useEscapeLayer(open, close)

  useEffect(() => {
    if (!open) return undefined
    panel.current?.querySelector('button')?.focus()
    const away = (e) => { if (!panel.current?.contains(e.target)) close() }
    document.addEventListener('pointerdown', away)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', away)
      window.removeEventListener('resize', close)
    }
  }, [open, picking])

  const toggle = (e) => {
    e.stopPropagation()
    if (open) return close()
    const r = e.currentTarget.getBoundingClientRect()
    const above = r.bottom > window.innerHeight / 2
    setAt({ left: Math.max(8, r.right - WIDTH), ...(above ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) })
  }

  const run = (fn) => () => { close(); fn() }

  const playNext = () => {
    const found = queue.findIndex((s) => s.id === song.id)
    if (found < 0) addToQueue(song)
    const from = found < 0 ? queue.length : found
    if (from > 0) reorderQueue(from, 0)
    toast.success(`“${track.title}” plays next`)
  }

  const addTo = async (playlist) => {
    close()
    const res = await addSongToPlaylist(user.id || user._id, playlist._id, song)
    if (res.success) toast.success(`Added to ${playlist.name}`)
    else toast.error(res.error)
  }

  const copy = async () => {
    const url = `${window.location.origin}${window.location.pathname}${track.albumHref}`
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Album link copied')
    } catch {
      toast.error('Could not copy the link')
    }
  }

  const mine = playlists.filter((p) => p._id && p.name && !p.isLikedSongs)

  return (
    <>
      <IconButton icon={MoreHorizontal} size="sm" label={`More actions for ${track.title}`} aria-haspopup="menu" aria-expanded={open} onPointerDown={(e) => e.stopPropagation()} onClick={toggle} className={className} />
      {open && createPortal(
        <div ref={panel} role="menu" aria-label={track.title} style={{ ...at, width: WIDTH, maxWidth: "calc(100vw - 16px)" }} className="sf-app fixed z-[2100] max-h-[60dvh] overflow-y-auto rounded-sf-lg sf-glass-strong p-1">
          {picking ? (
            <>
              <Item icon={ChevronLeft} onClick={() => setPicking(false)}>Back</Item>
              <Item icon={Plus} onClick={run(openCreate)}>New playlist</Item>
              {mine.map((p) => <Item key={p._id} icon={FolderPlus} onClick={() => addTo(p)}>{p.name}</Item>)}
            </>
          ) : (
            <>
              <Item icon={CornerDownRight} onClick={run(playNext)}>Play next</Item>
              <Item icon={ListPlus} onClick={run(() => { addToQueue(song); toast.success('Added to queue') })}>Add to queue</Item>
              <Item icon={Radio} onClick={run(() => { startRadio(song); toast.success('Starting radio from this song') })}>Start song radio</Item>
              {canAsk(song) && <Item icon={Sparkles} onClick={run(() => askAbout(song))}>Ask about this song</Item>}
              <Item icon={FolderPlus} onClick={() => (user ? setPicking(true) : run(openAuth)())}>Add to playlist</Item>
              {track.artistHref && <Item icon={Mic2} onClick={run(() => navigate(track.artistHref.slice(1)))}>Go to artist</Item>}
              {track.albumHref && <Item icon={Disc3} onClick={run(() => navigate(track.albumHref.slice(1)))}>Go to album</Item>}
              {track.albumHref && <Item icon={Link2} onClick={run(copy)}>Copy album link</Item>}
            </>
          )}
        </div>,
        document.body,
      )}
    </>
  )
}
