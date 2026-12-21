import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ListPlus, Heart, Plus, Check } from 'lucide-react'
import { Cover, IconButton, cn, FOCUS_RING } from '@/ui'
import { useEscapeLayer } from '@/ui/useEscapeLayer'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { useShell } from './shellContext'
import { toTrack } from './track'
import { playlistCover } from './playlistArt'

const WIDTH = 288

function Row({ icon: Icon, title, subtitle, image, checked, disabled, onClick }) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex w-full cursor-pointer items-center gap-3 rounded-sf-md px-2 py-2 text-left sf-transition',
        'hover:bg-sf-surface-3 disabled:cursor-default disabled:opacity-55',
        FOCUS_RING,
      )}
    >
      {image != null ? (
        <Cover src={image} framed className="!size-10 shrink-0 !rounded-sf-sm" />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-sf-sm border border-sf-border bg-sf-surface-3 text-sf-fg-muted">
          <Icon size={18} aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-sf-fg">{title}</span>
        {subtitle && <span className="block truncate text-xs text-sf-fg-muted">{subtitle}</span>}
      </span>
      {checked && <Check size={16} className="shrink-0 text-sf-accent" aria-hidden="true" />}
    </button>
  )
}

/** Plus control + popover: user playlists vs Liked Songs (likes API, not playlist add-song). */
export function AddToPlaylistMenu({ song, className, buttonSize = 'sm' }) {
  const [at, setAt] = useState(null)
  const [busy, setBusy] = useState(false)
  const panel = useRef(null)
  const trigger = useRef(null)
  const toast = useToast()
  const { user, openAuth, openCreate } = useShell()
  const {
    playlists = [],
    likedSongIds,
    addSongToPlaylist,
    toggleLikeSong,
  } = usePlayer()

  const track = song ? toTrack(song) : null
  const open = !!at && !!song
  const close = () => setAt(null)
  useEscapeLayer(open, close)

  const songId = song ? String(song.id) : ''
  const liked = !!(songId && likedSongIds && (likedSongIds.has ? likedSongIds.has(songId) : likedSongIds.includes?.(songId)))
  const mine = playlists.filter((p) => p._id && p.name && !p.isLikedSongs)

  const songInPlaylist = (p) => (p.songs || []).some((s) => String((s.song || s).id) === songId)

  useEffect(() => {
    if (!open) return undefined
    panel.current?.querySelector('button[role="menuitem"]')?.focus()
    const away = (e) => {
      if (panel.current?.contains(e.target) || trigger.current?.contains(e.target)) return
      close()
    }
    document.addEventListener('pointerdown', away)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', away)
      window.removeEventListener('resize', close)
    }
  }, [open])

  const toggle = () => {
    if (!song) return
    if (open) return close()
    if (!user) {
      openAuth()
      return
    }
    const r = trigger.current.getBoundingClientRect()
    const left = Math.min(Math.max(8, r.right - WIDTH), window.innerWidth - WIDTH - 8)
    setAt({ left, bottom: window.innerHeight - r.top + 10 })
  }

  const addToPlaylist = async (playlist) => {
    if (busy) return
    setBusy(true)
    const res = await addSongToPlaylist(user.id || user._id, playlist._id, song)
    setBusy(false)
    close()
    if (res.success) toast.success(`Added to “${playlist.name}”`)
    else toast.error(res.error || 'Could not add to playlist')
  }

  const addToLiked = async () => {
    if (busy || liked) return
    setBusy(true)
    await toggleLikeSong(song)
    setBusy(false)
    close()
  }

  const onNewPlaylist = () => {
    close()
    openCreate()
  }

  if (!song) return null

  return (
    <>
      <span ref={trigger} className={cn('inline-flex', className)}>
        <IconButton
          icon={ListPlus}
          size={buttonSize}
          label={`Add ${track.title} to playlist`}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={toggle}
          className="!size-9"
        />
      </span>
      {open && createPortal(
        <div
          ref={panel}
          role="menu"
          aria-label="Add to playlist"
          style={{ ...at, width: WIDTH }}
          className="sf-app sf-dialog fixed z-[2100] max-h-[min(22rem,55vh)] overflow-hidden rounded-sf-xl border border-sf-border bg-sf-surface-1 shadow-sf-3"
        >
          <div className="border-b border-sf-border px-3 py-2.5">
            <p className="truncate text-sm font-bold text-sf-fg">Add to playlist</p>
            <p className="truncate text-xs text-sf-fg-muted">{track.title}</p>
          </div>

          <div className="sf-scroll overflow-y-auto p-1.5">
            <p className="px-2 pb-1 pt-1 sf-eyebrow">Your library</p>
            <Row
              icon={Heart}
              image={playlistCover({ isLikedSongs: true })}
              title="Liked Songs"
              subtitle={liked ? 'Saved to your likes' : 'Like this track'}
              checked={liked}
              disabled={busy || liked}
              onClick={addToLiked}
            />

            <p className="mt-2 px-2 pb-1 sf-eyebrow">Playlists</p>
            {mine.length === 0 ? (
              <p className="px-2 py-3 text-xs text-sf-fg-muted">No playlists yet. Create one below.</p>
            ) : (
              mine.map((p) => {
                const inList = songInPlaylist(p)
                return (
                  <Row
                    key={p._id}
                    icon={Plus}
                    image={playlistCover(p)}
                    title={p.name}
                    subtitle={`${p.songs?.length || 0} songs`}
                    checked={inList}
                    disabled={busy || inList}
                    onClick={() => addToPlaylist(p)}
                  />
                )
              })
            )}
          </div>

          <div className="border-t border-sf-border p-1.5">
            <button
              type="button"
              onClick={onNewPlaylist}
              className={cn(
                'flex w-full cursor-pointer items-center justify-center gap-2 rounded-sf-md px-3 py-2.5 text-sm font-semibold text-sf-fg',
                'hover:bg-sf-surface-3 sf-transition',
                FOCUS_RING,
              )}
            >
              <Plus size={16} aria-hidden="true" />
              New playlist
            </button>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}