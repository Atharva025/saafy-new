import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { MoreHorizontal, CornerDownRight, ListPlus, Radio, FolderPlus, Mic2, Disc3, Link2, ChevronLeft, Plus, Sparkles, Scissors } from 'lucide-react'
import { Cover, IconButton, cn, FOCUS_RING } from '@/ui'
import { useEscapeLayer } from '@/ui/useEscapeLayer'
import { useIsPhone, useSwipeDown } from '@/ui/touch'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { useShell } from './shellContext'
import { toTrack } from './track'
import { openClip } from './clip'
import { askAbout, canAsk } from './assistantStore'

const WIDTH = 236

function Item({ icon: Icon, children, onClick }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={cn('flex w-full cursor-pointer items-center gap-3 rounded-sf-sm px-3 py-2 text-left text-sm font-semibold text-sf-fg hover:bg-sf-surface-3 touch:min-h-11 phone:min-h-13 phone:gap-4 phone:text-base phone:font-medium', FOCUS_RING)}>
      <Icon size={16} aria-hidden="true" className="shrink-0 text-sf-fg-muted" />
      <span className="truncate">{children}</span>
    </button>
  )
}

/** Pop-up beside the button; on phones, a sheet headed by the song. */
function MenuPanel({ at, track, close, picking, children }) {
  const panel = useRef(null)
  const phone = useIsPhone()
  const grab = useSwipeDown(close, panel)
  useEscapeLayer(true, close)
  useEffect(() => { panel.current?.querySelector('[role="menuitem"]')?.focus({ preventScroll: true }) }, [picking])
  useEffect(() => {
    window.addEventListener('resize', close)
    return () => window.removeEventListener('resize', close)
  }, [close])

  return createPortal(
    <div className="sf-app fixed inset-0 z-[2100]" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <div aria-hidden="true" onClick={close} className="absolute inset-0 phone:animate-[sf-fade_200ms] phone:bg-sf-overlay" />
      <div
        ref={panel}
        role="menu"
        aria-label={track.title}
        style={phone ? undefined : { ...at, width: WIDTH, maxWidth: 'calc(100vw - 16px)' }}
        className={cn('absolute flex flex-col sf-glass-strong', phone ? 'sf-sheet inset-x-0 bottom-0 max-h-[85dvh] !rounded-t-sf-xl !border-x-0 !border-b-0 pb-[env(safe-area-inset-bottom)] animate-[sf-sheet-in_260ms_var(--sf-ease)]' : 'max-h-[60dvh] rounded-sf-lg land:max-h-[calc(100dvh-1rem)]')}
      >
        {phone && (
          <div {...grab} className="shrink-0 border-b border-sf-border px-4 pb-3">
            <span aria-hidden="true" className="mx-auto mb-3 mt-2.5 block h-1 w-9 rounded-full bg-sf-fg/25" />
            <div className="flex items-center gap-3">
              <Cover src={track.image} alt="" sizes="48px" className="size-12 shrink-0" />
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-sf-fg">{track.title}</p>
                <p className="truncate text-sm text-sf-fg-muted">{track.artist}</p>
              </div>
            </div>
          </div>
        )}
        <div className="min-h-0 overflow-y-auto overscroll-contain p-1 phone:px-2 phone:py-2">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

/** Actions for one song: queue, radio, playlists, navigation, link. */
export default function TrackMenu({ song, className, current = false }) {
  const [at, setAt] = useState(null)
  const [picking, setPicking] = useState(false)
  const navigate = useNavigate()
  const toast = useToast()
  const { user, openAuth, openCreate } = useShell()
  const { queue = [], playlists = [], addToQueue, reorderQueue, startRadio, addSongToPlaylist } = usePlayer()
  const track = toTrack(song)
  const open = !!at

  const close = useCallback(() => { setAt(null); setPicking(false) }, [])

  const toggle = (e) => {
    e.stopPropagation()
    if (open) return close()
    const r = e.currentTarget.getBoundingClientRect()
    const above = r.bottom > window.innerHeight / 2
    const short = window.innerHeight <= 520 // a phone held sideways: use the full height
    setAt({ left: Math.max(8, r.right - WIDTH), ...(short ? { top: 8 } : above ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) })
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
      {open && (
        <MenuPanel at={at} track={track} close={close} picking={picking}>
          {picking ? (
            <>
              <Item icon={ChevronLeft} onClick={() => setPicking(false)}>Back</Item>
              <Item icon={Plus} onClick={run(openCreate)}>New playlist</Item>
              {mine.map((p) => <Item key={p._id} icon={FolderPlus} onClick={() => addTo(p)}>{p.name}</Item>)}
            </>
          ) : (
            <>
              {!current && (
                <>
                  <Item icon={CornerDownRight} onClick={run(playNext)}>Play next</Item>
                  <Item icon={ListPlus} onClick={run(() => { addToQueue(song); toast.success('Added to queue') })}>Add to queue</Item>
                </>
              )}
              <Item icon={Radio} onClick={run(() => { startRadio(song); toast.info('Finding songs for your radio…') })}>Start song radio</Item>
              <Item icon={Scissors} onClick={run(() => openClip(song))}>Make a clip</Item>
              {canAsk(song) && <Item icon={Sparkles} onClick={run(() => askAbout(song))}>Ask about this song</Item>}
              <Item icon={FolderPlus} onClick={() => (user ? setPicking(true) : run(openAuth)())}>Add to playlist</Item>
              {track.artistHref && <Item icon={Mic2} onClick={run(() => navigate(track.artistHref.slice(1)))}>Go to artist</Item>}
              {track.albumHref && <Item icon={Disc3} onClick={run(() => navigate(track.albumHref.slice(1)))}>Go to album</Item>}
              {track.albumHref && <Item icon={Link2} onClick={run(copy)}>Copy album link</Item>}
            </>
          )}
        </MenuPanel>
      )}
    </>
  )
}
