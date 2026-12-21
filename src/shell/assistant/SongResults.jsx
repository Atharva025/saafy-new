import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ListMusic, ListPlus, Pencil, Play, X } from 'lucide-react'
import { Button, Cover, IconButton, Surface, TrackRow, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { toTrack } from '../track'
import { updateMessage } from '../assistantStore'

const summary = (songs) => {
  const minutes = Math.round(songs.reduce((sum, s) => sum + (Number(s.duration) || 0), 0) / 60)
  return `${songs.length} ${songs.length === 1 ? 'song' : 'songs'}${minutes ? ` · ${minutes} min` : ''}`
}

/** Four covers for a playlist that has no artwork of its own yet. */
function Mosaic({ songs }) {
  const art = [...new Set(songs.map((s) => toTrack(s).image).filter(Boolean))].slice(0, 4)
  if (art.length < 4) return <Cover src={art[0]} alt="" framed className="size-20 shrink-0 !rounded-sf-md" />
  return (
    <div aria-hidden="true" className="sf-art-frame grid size-20 shrink-0 grid-cols-2 gap-px overflow-hidden rounded-sf-md bg-sf-border/60">
      {art.map((src) => <Cover key={src} src={src} alt="" sizes="40px" className="!rounded-none" />)}
    </div>
  )
}

/** Songs from one answer. A playlist draft can also be renamed, trimmed and saved. */
export function SongResults({ message, index, userId }) {
  const { currentSong, isPlaying, playSong, togglePlay, addToQueue, createPlaylist } = usePlayer()
  const toast = useToast()
  const [failed, setFailed] = useState(false)
  const { songs, isDraft: draft, playlistName = '', saving, savedId } = message
  const name = playlistName.trim()
  const backdrop = draft ? toTrack(songs[0]).image : null

  const queueAll = () => {
    songs.forEach(addToQueue)
    toast.success(`${summary(songs).split(' · ')[0]} added to queue`)
  }

  const save = async (e) => {
    e.preventDefault()
    if (!name || !songs.length || saving) return
    setFailed(false)
    updateMessage(index, { saving: true })
    const created = await createPlaylist(userId, name, null, songs)
    updateMessage(index, { saving: false, savedId: created?._id })
    setFailed(!created)
  }

  if (!songs.length) return null

  const actions = (
    <>
      <Button size="sm" variant="primary" icon={Play} onClick={() => playSong(songs[0], songs)}>Play all</Button>
      <Button size="sm" variant="ghost" icon={ListPlus} onClick={queueAll}>Queue</Button>
    </>
  )

  return (
    <Surface level={1} className="sf-list-panel mt-3 overflow-hidden">
      {draft ? (
        <form onSubmit={save} className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 overflow-hidden border-b border-sf-border p-4">
          {backdrop && (
            <div aria-hidden="true" className="sf-wash pointer-events-none absolute inset-0 overflow-hidden">
              <div
                className="absolute inset-0 scale-125 bg-cover bg-center opacity-20 blur-3xl saturate-150"
                style={{ backgroundImage: `url("${backdrop}")` }}
              />
              <div className="absolute inset-0 bg-gradient-to-r from-sf-surface-1/75 via-sf-surface-1/60 to-sf-surface-1/75" />
            </div>
          )}
          <div className="relative z-[1]">
            <Mosaic songs={songs} />
          </div>
          <div className="relative z-[1] min-w-0 self-center">
            <p className="sf-eyebrow flex items-center gap-1.5">
              <ListMusic size={12} aria-hidden="true" className="text-sf-accent" />
              <span>Playlist draft</span>
            </p>
            <div className="group/title relative mt-1 flex items-center gap-2">
              <input
                value={playlistName}
                onChange={(e) => updateMessage(index, { playlistName: e.target.value })}
                readOnly={!!savedId}
                maxLength={80}
                aria-label="Playlist name"
                className="sf-inline-search-input sf-assistant-draft-input w-full min-w-0 truncate !px-0 !py-0.5 text-xl font-bold tracking-tight text-sf-fg"
              />
              {!savedId && (
                <Pencil
                  size={13}
                  aria-hidden="true"
                  className="shrink-0 text-sf-fg-subtle opacity-0 sf-transition group-hover/title:opacity-100 group-focus-within/title:opacity-0"
                />
              )}
            </div>
            <p className="mt-0.5 text-xs tabular-nums text-sf-fg-muted">{summary(songs)}</p>
          </div>
          <div className="relative z-[1] col-span-2 sm:col-span-1 sm:col-start-2">
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              {actions}
              {savedId ? (
                <p role="status" className="inline-flex items-center gap-1.5 rounded-full border border-sf-accent/25 bg-sf-accent-soft px-3 py-1 text-xs font-semibold text-sf-fg">
                  <Check size={13} aria-hidden="true" className="text-sf-accent" /> Saved
                  <Link to={`/playlist/${savedId}`} className={cn('ml-1 rounded text-sf-accent underline underline-offset-2 hover:opacity-80', FOCUS_RING)}>Open playlist</Link>
                </p>
              ) : (
                <Button size="sm" type="submit" loading={saving} disabled={!name}>Save playlist</Button>
              )}
            </div>
            {failed && <p role="alert" className="mt-2 text-xs text-sf-danger">Couldn’t save the playlist. Try again.</p>}
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sf-border bg-sf-surface-2/35 px-4 py-2.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold tabular-nums text-sf-fg-muted">
            <ListMusic size={13} aria-hidden="true" className="text-sf-accent" />
            <span>{summary(songs)}</span>
          </p>
          <div className="flex items-center gap-1.5">{actions}</div>
        </div>
      )}
      <div className="p-1.5">
        {songs.map((s, i) => (
          <TrackRow
            key={s.id}
            index={i}
            track={toTrack(s)}
            active={currentSong?.id === s.id}
            playing={isPlaying}
            onPlay={() => (currentSong?.id === s.id ? togglePlay() : playSong(s, songs))}
            actions={draft && !savedId && (
              <IconButton
                icon={X}
                size="sm"
                label={`Remove ${toTrack(s).title} from the draft`}
                className="text-sf-fg-subtle hover:text-sf-danger"
                onClick={() => updateMessage(index, { songs: songs.filter((x) => x.id !== s.id) })}
              />
            )}
          />
        ))}
      </div>
    </Surface>
  )
}
