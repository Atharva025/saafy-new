import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CircleAlert, CheckCircle2, ClipboardPaste } from 'lucide-react'
import { Button, Cover, Field, IconButton, Modal } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { playlistCover } from './playlistArt'

const PLAYLIST_LINK = /(open\.spotify\.com\/(intl-[a-z-]+\/)?playlist\/|^spotify:playlist:)[a-zA-Z0-9]+/

/** Copies a public Spotify playlist into the user's library. */
export default function ImportSpotifyDialog({ isOpen, onClose, userId }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { importSpotifyPlaylist } = usePlayer()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)

  // an import in progress keeps its state, so reopening shows where it got to
  const close = () => {
    if (!busy) { setUrl(''); setError(''); setDone(null) }
    onClose()
  }

  const submit = async (e) => {
    e?.preventDefault()
    const link = url.trim()
    if (!PLAYLIST_LINK.test(link)) return setError('Paste a playlist link, like https://open.spotify.com/playlist/…')
    setBusy(true)
    setError('')
    const result = await importSpotifyPlaylist(userId, link)
    setBusy(false)
    if (!result.success) return setError(result.error)
    setDone(result.playlist)
    toast.success(`Imported “${result.playlist.name}”`)
  }

  const paste = async () => {
    try {
      setUrl((await navigator.clipboard.readText()).trim())
      setError('')
    } catch {
      setError('Your browser blocked the clipboard. Paste with Ctrl+V instead.')
    }
  }

  const open = () => {
    const id = done._id
    close()
    navigate(`/playlist/${id}`)
  }

  const count = done?.songs?.length || 0

  return (
    <Modal
      open={isOpen}
      onClose={close}
      title="Import from Spotify"
      className="sf-spotify"
      footer={done ? (
        <>
          <Button variant="ghost" onClick={() => { setDone(null); setUrl('') }}>Import another</Button>
          <Button variant="primary" onClick={open}>Open playlist</Button>
        </>
      ) : (
        <>
          <Button variant="ghost" onClick={close}>{busy ? 'Hide' : 'Cancel'}</Button>
          <Button variant="primary" loading={busy} disabled={!url.trim()} onClick={submit}>{busy ? 'Importing' : 'Import'}</Button>
        </>
      )}
    >
      {done ? (
        <div className="flex items-center gap-4" role="status">
          <Cover src={playlistCover(done)} framed className="size-24 shrink-0" />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-sf-accent">
              <CheckCircle2 size={14} aria-hidden="true" /> Added to your library
            </p>
            <p className="mt-1 line-clamp-2 text-lg font-bold text-sf-fg">{done.name}</p>
            <p className="text-sm text-sf-fg-muted">{count} {count === 1 ? 'song' : 'songs'}</p>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="flex items-end gap-2">
            <Field className="min-w-0 flex-1" label="Playlist link" type="url" value={url} disabled={busy} placeholder="https://open.spotify.com/playlist/…" onChange={(e) => { setUrl(e.target.value); setError('') }} data-autofocus />
            <IconButton icon={ClipboardPaste} label="Paste from clipboard" onClick={paste} disabled={busy} />
          </div>
          {error && (
            <div role="alert" className="sf-alert sf-alert--danger flex items-start gap-3 p-3">
              <CircleAlert size={18} className="mt-0.5 shrink-0 text-sf-danger" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-sf-fg">That didn&apos;t work</p>
                <p className="mt-0.5 break-words text-xs leading-relaxed text-sf-fg-muted">{error}</p>
              </div>
            </div>
          )}
          {busy ? (
            <p role="status" className="text-sm text-sf-fg-muted">Reading the playlist. Long ones can take a minute.</p>
          ) : (
            <ol className="sf-import-steps list-decimal space-y-1.5 pl-5 text-sm text-sf-fg-muted">
              <li>In Spotify, open the playlist and make sure it is public.</li>
              <li>Choose Share, then Copy link to playlist.</li>
              <li>Paste it here. The track list is copied, and songs play from Saafy&apos;s catalogue.</li>
            </ol>
          )}
        </form>
      )}
    </Modal>
  )
}
