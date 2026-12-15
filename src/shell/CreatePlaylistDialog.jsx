import { useRef, useState } from 'react'
import { ImagePlus, AlertCircle, X } from 'lucide-react'
import { Button, Field, Modal, cn, FOCUS_RING } from '@/ui'
import { compressImage } from '@/utils/image'

/** New-playlist form: name + optional cover (click or drop an image). */
export default function CreatePlaylistDialog({ isOpen, onClose, userId, createPlaylist, onCreated }) {
  const [name, setName] = useState('')
  const [cover, setCover] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileInput = useRef(null)

  const reset = () => { setName(''); setCover(null); setError(''); setDragging(false) }
  const close = () => { reset(); onClose() }

  const readCover = async (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return setError('Choose an image file (JPG, PNG or WebP).')
    try {
      setCover(await compressImage(file))
      setError('')
    } catch {
      setError("Couldn't read that image. Try another one.")
    }
  }

  const submitPlaylist = async (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError('Give your playlist a name.')
    setBusy(true)
    setError('')
    try {
      const created = await createPlaylist(userId, trimmed, cover)
      if (!created) return setError("Couldn't create the playlist. Try again.")
      onCreated(trimmed)
      close()
    } catch {
      setError("Couldn't create the playlist. Try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={isOpen}
      onClose={close}
      title="New playlist"
      footer={
        <>
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button variant="primary" type="submit" form="create-playlist-form" loading={busy} disabled={!name.trim()}>Create</Button>
        </>
      }
    >
      <form id="create-playlist-form" onSubmit={submitPlaylist} className="flex flex-col gap-6 sm:flex-row sm:items-start" noValidate>
        <div className="relative shrink-0 self-center sm:self-start">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); readCover(e.dataTransfer.files?.[0]) }}
            aria-label={cover ? 'Change cover image' : 'Add a cover image'}
            className={cn(
              'group relative grid size-36 place-items-center overflow-hidden rounded-sf-md border border-dashed text-sf-fg-subtle cursor-pointer sf-transition hover:border-sf-fg-subtle hover:text-sf-fg',
              dragging ? 'border-sf-accent bg-sf-accent-soft' : 'border-sf-border-strong bg-sf-surface-2',
              FOCUS_RING,
            )}
          >
            {cover ? (
              <img src={cover} alt="" className="size-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-2 text-xs font-medium">
                <ImagePlus size={24} aria-hidden="true" /> Add cover
              </span>
            )}
          </button>
          {cover && (
            <button
              type="button"
              onClick={() => setCover(null)}
              aria-label="Remove cover image"
              className={cn('absolute -right-2 -top-2 grid size-7 place-items-center rounded-full bg-sf-surface-3 text-sf-fg shadow-sf-2 cursor-pointer hover:bg-sf-primary hover:text-sf-on-primary', FOCUS_RING)}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
          <input ref={fileInput} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => readCover(e.target.files?.[0])} />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Field label="Name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="My playlist" data-autofocus required />
          <p className="text-xs text-sf-fg-subtle">You can rename it or change the cover later.</p>
          {error && (
            <p role="alert" className="flex items-start gap-2 text-sm text-sf-danger">
              <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> {error}
            </p>
          )}
        </div>
      </form>
    </Modal>
  )
}
