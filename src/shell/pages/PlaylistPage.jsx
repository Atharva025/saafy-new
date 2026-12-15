import { useMemo, useState } from 'react'
import { useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { Pencil, Trash2, Users, X, ListMusic, Search as SearchIcon, UserMinus } from 'lucide-react'
import { Button, IconButton, Surface, TrackRow, Modal, Field, Skeleton } from '@/ui'
import { usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { addCollaborator, removeCollaborator } from '@/lib/api'
import { toTrack } from '../track'
import { playlistCover, LIKED_ID } from '../playlistArt'
import { MediaHero } from '../MediaHero'
import { usePlaySet } from '../usePlaySet'

const idOf = (v) => String(v?._id || v?.id || v || '')

export default function PlaylistPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, openAuth } = useOutletContext()
  const toast = useToast()
  const {
    playlists = [], playlistsLoading, currentSong, isPlaying, playSong, togglePlay,
    updatePlaylist, deletePlaylist, removeSongFromPlaylist, loadPlaylists,
  } = usePlayer()

  const uid = user ? idOf(user) : null
  const playlist = playlists.find((p) => p._id === id)
  const isLiked = id === LIKED_ID
  const isOwner = !!playlist && !isLiked && idOf(playlist.userId) === uid
  const canEdit = !!playlist && (isLiked || isOwner || (playlist.collaborators || []).some((c) => idOf(c) === uid))

  const songs = useMemo(() => (playlist?.songs || []).map((s) => s.song || s), [playlist])
  const { playAll, shuffleAll } = usePlaySet(songs)

  const [renameOpen, setRenameOpen] = useState(false)
  const [name, setName] = useState('')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [collabOpen, setCollabOpen] = useState(false)
  const [collabName, setCollabName] = useState('')
  const [busy, setBusy] = useState(false)

  if (!user) {
    return (
      <Surface level={1} className="sf-empty flex flex-col items-center gap-3 px-6 py-14 text-center">
        <ListMusic size={28} aria-hidden="true" className="text-sf-fg-subtle" />
        <p className="text-sm text-sf-fg-muted">Sign in to view your playlists.</p>
        <Button variant="primary" onClick={openAuth}>Sign in</Button>
      </Surface>
    )
  }

  if (!playlist) {
    return playlistsLoading ? (
      <div aria-busy="true" aria-label="Loading playlist"><Skeleton className="h-56 w-full" /></div>
    ) : (
      <Surface level={1} className="sf-empty flex flex-col items-center gap-3 px-6 py-14 text-center">
        <ListMusic size={28} aria-hidden="true" className="text-sf-fg-subtle" />
        <p className="text-sm text-sf-fg-muted">This playlist doesn't exist or you don't have access to it.</p>
        <Button variant="secondary" onClick={() => navigate('/library')}>Back to library</Button>
      </Surface>
    )
  }

  const minutes = Math.round(songs.reduce((n, s) => n + (Number(s.duration) || 0), 0) / 60)
  const owner = isLiked ? user.displayName || user.username : playlist.userId?.username
  const collaborators = playlist.collaborators || []
  const meta = [
    owner,
    `${songs.length} ${songs.length === 1 ? 'song' : 'songs'}`,
    minutes ? `${minutes} min` : null,
    collaborators.length ? `${collaborators.length} collaborator${collaborators.length === 1 ? '' : 's'}` : null,
  ].filter(Boolean).join(' · ')

  const rename = async (e) => {
    e.preventDefault()
    const next = name.trim()
    if (!next) return
    setBusy(true)
    const ok = await updatePlaylist(uid, playlist._id, next, playlist.image || undefined)
    setBusy(false)
    if (ok) { setRenameOpen(false); toast.success('Playlist renamed') } else toast.error('Could not rename playlist')
  }

  const remove = async () => {
    setBusy(true)
    const ok = await deletePlaylist(uid, playlist._id)
    setBusy(false)
    if (ok) { toast.success('Playlist deleted'); navigate('/library') } else { setDeleteOpen(false); toast.error('Could not delete playlist') }
  }

  const removeSong = async (s) => {
    const ok = await removeSongFromPlaylist(uid, playlist._id, String(s.id))
    toast[ok ? 'success' : 'error'](ok ? `Removed “${s.name || s.title}”` : 'Could not remove that song')
  }

  const addCollab = async (e) => {
    e.preventDefault()
    if (!collabName.trim()) return
    setBusy(true)
    const res = await addCollaborator(playlist._id, uid, collabName.trim())
    setBusy(false)
    if (res?.success) { setCollabName(''); await loadPlaylists(uid); toast.success('Collaborator added') } else toast.error(res?.error || 'Could not add collaborator')
  }

  const removeCollab = async (c) => {
    const res = await removeCollaborator(playlist._id, uid, idOf(c))
    if (res?.success) { await loadPlaylists(uid); toast.success('Collaborator removed') } else toast.error(res?.error || 'Could not remove collaborator')
  }

  return (
    <div>
      <MediaHero
        eyebrow={isLiked ? 'Your collection' : 'Playlist'}
        title={playlist.name}
        image={playlistCover({ ...playlist, _id: id })}
        meta={meta}
        onPlay={playAll}
        onShuffle={shuffleAll}
        disabled={!songs.length}
      >
        {isOwner && (
          <>
            <IconButton icon={Pencil} label="Rename playlist" onClick={() => { setName(playlist.name); setRenameOpen(true) }} />
            <IconButton icon={Users} label="Manage collaborators" onClick={() => setCollabOpen(true)} />
            <IconButton icon={Trash2} label="Delete playlist" onClick={() => setDeleteOpen(true)} />
          </>
        )}
      </MediaHero>

      {songs.length === 0 ? (
        <Surface level={1} className="sf-empty flex flex-col items-center gap-3 px-6 py-12 text-center">
          <ListMusic size={28} aria-hidden="true" className="text-sf-fg-subtle" />
          <p className="text-sm text-sf-fg-muted">{isLiked ? 'Songs you like will show up here.' : 'This playlist is empty. Find songs and add them.'}</p>
          <Button variant="primary" icon={SearchIcon} onClick={() => navigate('/search')}>Find songs</Button>
        </Surface>
      ) : (
        <Surface level={1} className="p-2">
          {songs.map((s, i) => (
            <TrackRow
              key={`${s.id}-${i}`}
              track={toTrack(s)}
              index={i}
              active={currentSong?.id === s.id}
              playing={currentSong?.id === s.id && isPlaying}
              onPlay={() => (currentSong?.id === s.id ? togglePlay() : playSong(s, songs))}
              actions={canEdit && <IconButton icon={X} size="sm" label={`Remove ${s.name || s.title} from ${isLiked ? 'liked songs' : 'playlist'}`} onClick={() => removeSong(s)} />}
            />
          ))}
        </Surface>
      )}

      <Modal
        open={renameOpen}
        onClose={() => setRenameOpen(false)}
        title="Rename playlist"
        footer={<><Button variant="ghost" onClick={() => setRenameOpen(false)}>Cancel</Button><Button variant="primary" loading={busy} onClick={rename}>Save</Button></>}
      >
        <form onSubmit={rename}><Field label="Name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></form>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete playlist?"
        footer={<><Button variant="ghost" onClick={() => setDeleteOpen(false)}>Cancel</Button><Button variant="danger" loading={busy} onClick={remove}>Delete</Button></>}
      >
        “{playlist.name}” will be permanently deleted for you and any collaborators. This can't be undone.
      </Modal>

      <Modal open={collabOpen} onClose={() => setCollabOpen(false)} title="Collaborators">
        <form onSubmit={addCollab} className="flex items-end gap-2">
          <Field className="flex-1" label="Add by username" value={collabName} onChange={(e) => setCollabName(e.target.value)} />
          <Button type="submit" variant="primary" loading={busy}>Add</Button>
        </form>
        <ul className="mt-4 divide-y divide-sf-border">
          {collaborators.length === 0 && <li className="py-3 text-sm text-sf-fg-muted">No collaborators yet.</li>}
          {collaborators.map((c) => (
            <li key={idOf(c)} className="flex items-center justify-between py-2">
              <span className="text-sm font-medium text-sf-fg">{c.username || idOf(c)}</span>
              <IconButton icon={UserMinus} size="sm" label={`Remove ${c.username || 'collaborator'}`} onClick={() => removeCollab(c)} />
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  )
}
