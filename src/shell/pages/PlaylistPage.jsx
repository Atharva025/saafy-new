import { useMemo, useState } from 'react'
import { useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { Pencil, Trash2, Users, X, ListMusic, Search as SearchIcon, UserMinus, ArrowUpDown, Check, Globe } from 'lucide-react'
import { Button, IconButton, Surface, TrackRow, Modal, Skeleton, Field } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { addCollaborator, removeCollaborator, reorderPlaylist } from '@/lib/api'
import { toTrack } from '../track'
import { playlistCover, LIKED_ID } from '../playlistArt'
import { MediaHero } from '../MediaHero'
import { usePlaySet } from '../usePlaySet'
import { ListTools } from '../ListTools'
import { useSongList, SONG_SORTS } from '../useSongList'
import EditPlaylistDialog from '../EditPlaylistDialog'
import ReorderList from '../ReorderList'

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
  const { query, setQuery, sort, setSort, list: shownSongs, filtered } = useSongList(songs)

  const [editOpen, setEditOpen] = useState(false)
  const [order, setOrder] = useState(null) // songs while re-ordering, else null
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

  const save = async ({ name, description, image, isPublic }) => {
    const ok = await updatePlaylist(uid, playlist._id, name, image, { description, ...(isOwner ? { isPublic } : {}) })
    if (ok) toast.success('Playlist updated')
    return !!ok
  }

  const saveOrder = async () => {
    const next = order
    setOrder(null)
    if (next.every((s, i) => String(s.id) === String(songs[i]?.id))) return
    setBusy(true)
    const res = await reorderPlaylist(uid, playlist._id, next.map((s) => String(s.id)))
    if (res?.success) await loadPlaylists(uid)
    setBusy(false)
    toast[res?.success ? 'success' : 'error'](res?.success ? 'Order saved' : 'Could not save the new order')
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
        description={isLiked ? null : playlist.description}
        onPlay={playAll}
        onShuffle={shuffleAll}
        disabled={!songs.length}
      >
        {isOwner && (
          <>
            <IconButton icon={Pencil} label="Edit playlist" onClick={() => setEditOpen(true)} />
            <IconButton icon={Users} label="Manage collaborators" onClick={() => setCollabOpen(true)} />
            <IconButton icon={Trash2} label="Delete playlist" onClick={() => setDeleteOpen(true)} />
          </>
        )}
        {!isOwner && canEdit && !isLiked && <IconButton icon={Pencil} label="Edit playlist" onClick={() => setEditOpen(true)} />}
        {canEdit && !isLiked && songs.length > 1 && !order && (
          <IconButton icon={ArrowUpDown} label="Reorder songs" onClick={() => { setQuery(''); setOrder(songs) }} />
        )}
      </MediaHero>
      {isOwner && playlist.isPublic && (
        <p className="-mt-6 mb-6 flex items-center gap-1.5 text-xs text-sf-fg-subtle"><Globe size={13} aria-hidden="true" /> Anyone with the link can listen.</p>
      )}

      {songs.length === 0 ? (
        <Surface level={1} className="sf-empty flex flex-col items-center gap-3 px-6 py-12 text-center">
          <ListMusic size={28} aria-hidden="true" className="text-sf-fg-subtle" />
          <p className="text-sm text-sf-fg-muted">{isLiked ? 'Songs you like will show up here.' : 'This playlist is empty. Find songs and add them.'}</p>
          <Button variant="primary" icon={SearchIcon} onClick={() => navigate('/search')}>Find songs</Button>
        </Surface>
      ) : (
        order ? (
          <Surface level={1} className="sf-list-panel p-1.5">
            <div className="flex items-center justify-between gap-3 px-2 py-2">
              <p className="text-sm text-sf-fg-muted">Drag songs, or use the arrows, to change the order.</p>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setOrder(null)}>Cancel</Button>
                <Button variant="primary" icon={Check} loading={busy} onClick={saveOrder}>Done</Button>
              </div>
            </div>
            <ReorderList songs={order} onChange={setOrder} />
          </Surface>
        ) : (
        <>
        {songs.length > 6 && (
          <ListTools query={query} onQuery={setQuery} sort={sort} onSort={setSort} sorts={SONG_SORTS} placeholder="Filter this playlist" shown={shownSongs.length} total={songs.length} />
        )}
        {shownSongs.length === 0 && filtered ? (
          <Surface level={1} className="sf-empty-state px-6 py-10 text-center text-sm text-sf-fg-muted">Nothing in this playlist matches “{query.trim()}”.</Surface>
        ) : (
        <Surface level={1} className="sf-list-panel p-1.5">
          {shownSongs.map((s, i) => (
            <TrackRow
              key={`${s.id}-${i}`}
              track={toTrack(s)}
              index={i}
              active={currentSong?.id === s.id}
              playing={currentSong?.id === s.id && isPlaying}
              onPlay={() => (currentSong?.id === s.id ? togglePlay() : playSong(s, shownSongs))}
              actions={canEdit && <IconButton icon={X} size="sm" label={`Remove ${s.name || s.title} from ${isLiked ? 'liked songs' : 'playlist'}`} onClick={() => removeSong(s)} />}
            />
          ))}
        </Surface>
        )}
        </>
        )
      )}

      <EditPlaylistDialog open={editOpen} onClose={() => setEditOpen(false)} playlist={playlist} onSave={save} />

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
