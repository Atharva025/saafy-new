import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Link2, Check } from 'lucide-react'
import { Button, Field, Modal, Switch } from '@/ui'
import { compressImage } from '@/utils/image'
import { playlistCover } from './playlistArt'

/** Playlist details: name, description, cover, and whether anyone with the link can listen. */
export default function EditPlaylistDialog({ open, onClose, playlist, onSave }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [cover, setCover] = useState(null)
  const [isPublic, setIsPublic] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const file = useRef(null)

  useEffect(() => {
    if (!open) return
    setName(playlist.name || '')
    setDescription(playlist.description || '')
    setCover(playlist.image || null)
    setIsPublic(!!playlist.isPublic)
    setError('')
    setCopied(false)
    // Only when it opens: a playlist reload mid-edit must not wipe what is being typed.
  }, [open, playlist._id]) // eslint-disable-line react-hooks/exhaustive-deps

  const link = `${window.location.origin}${window.location.pathname}#/shared/${playlist._id}`
  const dirtyPublic = isPublic !== !!playlist.isPublic

  const pick = async (f) => {
    if (!f) return
    if (!f.type.startsWith('image/')) return setError('Choose an image file (JPG, PNG or WebP).')
    try { setCover(await compressImage(f)); setError('') } catch { setError("Couldn't read that image. Try another one.") }
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { setError('Copy failed. Select the link and copy it.') }
  }

  const submit = async (e) => {
    e?.preventDefault()
    if (!name.trim()) return setError('Give your playlist a name.')
    setBusy(true)
    const ok = await onSave({ name: name.trim(), description: description.trim(), image: cover || undefined, isPublic })
    setBusy(false)
    if (ok) onClose()
    else setError("Couldn't save your changes. Try again.")
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit playlist"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" type="submit" form="edit-playlist-form" loading={busy} disabled={!name.trim()}>Save</Button></>}
    >
      <form id="edit-playlist-form" onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-5 sm:flex-row">
          <button
            type="button"
            onClick={() => file.current?.click()}
            aria-label="Change cover"
            className="group relative size-32 shrink-0 cursor-pointer self-center overflow-hidden rounded-sf-md sm:self-start"
          >
            <img src={playlistCover({ ...playlist, image: cover })} alt="" className="size-full object-cover" />
            <span className="absolute inset-0 grid place-items-center bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <ImagePlus size={22} aria-hidden="true" />
            </span>
          </button>
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <Field label="Name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
            <Field as="textarea" rows={3} label="Description" hint={`${description.length}/300`} value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </div>

        <div>
          <Switch
            checked={isPublic}
            onChange={setIsPublic}
            label="Anyone with the link can listen"
            description="Turn this on to share the playlist. They can play it without signing in."
          />
          {isPublic && (
            <div className="mt-2 flex items-center gap-2">
              <input readOnly value={link} aria-label="Playlist link" onFocus={(e) => e.target.select()} className="min-w-0 flex-1 rounded-sf-md border border-sf-border bg-sf-surface-2 px-3 py-2 text-sm text-sf-fg-muted" />
              <Button variant="secondary" icon={copied ? Check : Link2} onClick={copy} disabled={dirtyPublic} title={dirtyPublic ? 'Save first to activate the link' : undefined}>{copied ? 'Copied' : 'Copy link'}</Button>
            </div>
          )}
          {isPublic && dirtyPublic && <p className="mt-1 text-xs text-sf-fg-subtle">Save to activate the link.</p>}
        </div>
        {error && <p role="alert" className="text-sm text-sf-danger">{error}</p>}
      </form>
    </Modal>
  )
}
