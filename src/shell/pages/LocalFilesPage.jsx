import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FilePlus2, FolderPlus, RefreshCw, Trash2, Pencil, ListPlus, X, HardDrive, Search as SearchIcon, Monitor } from 'lucide-react'
import { Button, IconButton, Surface, TrackRow, Modal, Field } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { isElectron, selectMusicFiles, selectMusicFolder, scanMusicFolder, parseMusicMetadata, electronStore } from '@/lib/electron'
import MetadataTaggerModal from '@/components/MetadataTaggerModal'
import { toTrack } from '../track'
import { usePlaySet } from '../usePlaySet'
import { MediaHero } from '../MediaHero'

const folderName = (p) => p.split(/[\\/]/).filter(Boolean).pop() || p

export default function LocalFilesPage() {
  const toast = useToast()
  const { currentSong, isPlaying, playSong, togglePlay, addToQueue } = usePlayer()
  const desktop = isElectron()

  const [songs, setSongs] = useState([])
  const [folders, setFolders] = useState([])
  const [progress, setProgress] = useState(null) // { current, total } while scanning
  const [filter, setFilter] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const [tagSong, setTagSong] = useState(null)
  const songsRef = useRef(songs)
  songsRef.current = songs

  useEffect(() => {
    if (!desktop) return
    ;(async () => {
      setSongs(await electronStore.get('localSongs', []))
      setFolders(await electronStore.get('musicFolders', []))
    })()
  }, [desktop])

  const persistSongs = useCallback(async (next) => {
    setSongs(next)
    await electronStore.set('localSongs', next)
  }, [])

  const persistFolders = useCallback(async (next) => {
    setFolders(next)
    await electronStore.set('musicFolders', next)
  }, [])

  /** Parse any not-yet-known file paths and add them to the library. */
  const importPaths = useCallback(async (paths) => {
    const known = new Set(songsRef.current.map((s) => s.filePath))
    const fresh = [...new Set(paths)].filter((p) => !known.has(p))
    if (!fresh.length) { toast.info('Nothing new to add'); return }
    const added = []
    for (let i = 0; i < fresh.length; i++) {
      setProgress({ current: i + 1, total: fresh.length })
      const meta = await parseMusicMetadata(fresh[i])
      if (meta) added.push(meta)
    }
    setProgress(null)
    await persistSongs([...songsRef.current, ...added])
    toast.success(`Added ${added.length} ${added.length === 1 ? 'song' : 'songs'}`)
  }, [persistSongs, toast])

  const addFiles = async () => {
    const files = await selectMusicFiles()
    if (files?.length) await importPaths(files)
  }

  const addFolder = async () => {
    const folder = await selectMusicFolder()
    if (!folder) return
    if (!folders.includes(folder)) await persistFolders([...folders, folder])
    setProgress({ current: 0, total: 0 })
    await importPaths(await scanMusicFolder(folder))
  }

  const rescan = async () => {
    setProgress({ current: 0, total: 0 })
    const all = []
    for (const f of folders) all.push(...(await scanMusicFolder(f)))
    await importPaths(all)
  }

  const removeFolder = (f) => persistFolders(folders.filter((x) => x !== f))

  const clearLibrary = async () => {
    await persistSongs([])
    setConfirmClear(false)
    toast.success('Library cleared')
  }

  const saveTags = async (updated) => {
    await persistSongs(songsRef.current.map((s) => (s.filePath === updated.filePath ? updated : s)))
  }

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return songs
    return songs.filter((s) => `${s.name} ${s.artist} ${s.album}`.toLowerCase().includes(q))
  }, [songs, filter])
  const { playAll, shuffleAll } = usePlaySet(visible)

  if (!desktop) {
    return (
      <Surface level={1} className="sf-empty sf-empty-state mx-auto mt-10 flex max-w-lg flex-col items-center gap-3 px-6 py-14 text-center">
        <Monitor size={28} aria-hidden="true" className="text-sf-fg-subtle" />
        <h1 className="text-2xl font-semibold tracking-tight text-sf-fg">Available in the desktop app</h1>
        <p className="text-sm text-sf-fg-muted">Playing music from your computer needs the Saafy desktop app, because browsers can't read your music folders.</p>
      </Surface>
    )
  }

  const scanning = progress !== null
  const pct = progress?.total ? Math.round((progress.current / progress.total) * 100) : 0
  const minutes = Math.round(songs.reduce((n, s) => n + (s.duration || 0), 0) / 60)

  return (
    <div>
      <MediaHero
        eyebrow="On this computer"
        title="Local files"
        image={songs.find((s) => s.image)?.image}
        meta={songs.length ? `${songs.length} songs · ${minutes} min · ${folders.length} ${folders.length === 1 ? 'folder' : 'folders'}` : 'Add music from your computer'}
        onPlay={playAll}
        onShuffle={shuffleAll}
        disabled={!visible.length}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Button variant="primary" size="sm" icon={FilePlus2} onClick={addFiles} disabled={scanning}>Add files</Button>
        <Button variant="secondary" size="sm" icon={FolderPlus} onClick={addFolder} disabled={scanning}>Add folder</Button>
        {folders.length > 0 && <Button variant="secondary" size="sm" icon={RefreshCw} onClick={rescan} disabled={scanning}>Rescan folders</Button>}
        {songs.length > 0 && <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setConfirmClear(true)} disabled={scanning}>Clear library</Button>}
      </div>

      {scanning && (
        <Surface level={1} className="sf-list-panel mb-4 p-4" role="status" aria-live="polite">
          <p className="mb-2 text-sm text-sf-fg">{progress.total ? `Reading tags… ${progress.current} of ${progress.total}` : 'Scanning folders…'}</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-sf-surface-3">
            <div className="h-full rounded-full sf-accent-fill sf-transition" style={{ width: `${pct}%` }} />
          </div>
        </Surface>
      )}

      {folders.length > 0 && (
        <ul className="mb-4 flex flex-wrap gap-2" aria-label="Watched folders">
          {folders.map((f) => (
            <li key={f} className="flex items-center gap-1 rounded-full bg-sf-surface-2 py-1 pl-3 pr-1 text-sm text-sf-fg-muted" title={f}>
              <HardDrive size={14} aria-hidden="true" /> <span className="max-w-48 truncate">{folderName(f)}</span>
              <IconButton icon={X} size="sm" label={`Stop watching ${folderName(f)}`} onClick={() => removeFolder(f)} className="!size-6" />
            </li>
          ))}
        </ul>
      )}

      {songs.length > 0 ? (
        <section className="sf-shelf" aria-label="Local songs">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <h2 className="sf-section-title px-1">
              {filter.trim() ? `Showing ${visible.length} of ${songs.length}` : `All songs · ${songs.length}`}
            </h2>
            <div className="relative w-full max-w-sm">
              <SearchIcon size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 z-[1] -translate-y-1/2 text-sf-fg-subtle" />
              <Field label="Filter local songs" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by title, artist or album" className="[&>label]:sr-only [&_input]:pl-9" />
            </div>
          </div>
          {visible.length === 0 ? (
            <div className="sf-empty-state rounded-sf-xl border border-sf-border bg-sf-surface-2/60 px-6 py-10 text-center text-sm text-sf-fg-muted">
              No songs match “{filter}”.
            </div>
          ) : (
            <Surface level={1} className="sf-list-panel p-1.5">
              {visible.map((s, i) => (
                <TrackRow
                  key={s.id}
                  track={toTrack(s)}
                  index={i}
                  active={currentSong?.id === s.id}
                  playing={currentSong?.id === s.id && isPlaying}
                  onPlay={() => (currentSong?.id === s.id ? togglePlay() : playSong(s, visible))}
                  actions={
                    <>
                      <IconButton icon={ListPlus} size="sm" label={`Add ${s.name} to queue`} onClick={() => { addToQueue(s); toast.success('Added to queue') }} />
                      <IconButton icon={Pencil} size="sm" label={`Edit tags for ${s.name}`} onClick={() => setTagSong(s)} />
                    </>
                  }
                />
              ))}
            </Surface>
          )}
        </section>
      ) : (
        !scanning && (
          <Surface level={1} className="sf-empty sf-empty-state flex flex-col items-center gap-3 px-6 py-14 text-center">
            <HardDrive size={28} aria-hidden="true" className="text-sf-fg-subtle" />
            <p className="max-w-sm text-sm text-sf-fg-muted">Your local library is empty. Add individual files or a whole folder to start listening.</p>
            <div className="flex gap-2">
              <Button variant="primary" icon={FolderPlus} onClick={addFolder}>Add folder</Button>
              <Button variant="secondary" icon={FilePlus2} onClick={addFiles}>Add files</Button>
            </div>
          </Surface>
        )
      )}

      <Modal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear local library?"
        footer={<><Button variant="ghost" onClick={() => setConfirmClear(false)}>Cancel</Button><Button variant="danger" onClick={clearLibrary}>Clear library</Button></>}
      >
        This removes {songs.length} songs from Saafy. Your files on disk are not touched.
      </Modal>

      <MetadataTaggerModal isOpen={!!tagSong} song={tagSong} onClose={() => setTagSong(null)} onSaveSuccess={saveTags} />
    </div>
  )
}
