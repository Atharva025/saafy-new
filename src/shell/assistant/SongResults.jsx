import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronDown, ListPlus, Play, X } from 'lucide-react'
import { Button, Cover, IconButton, Surface, TrackRow, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { toTrack } from '../track'
import { updateMessage } from '../assistantStore'

const PREVIEW = 5
const count = (n) => `${n} ${n === 1 ? 'song' : 'songs'}`
const summary = (songs) => {
  const minutes = Math.round(songs.reduce((sum, s) => sum + (Number(s.duration) || 0), 0) / 60)
  return `${count(songs.length)}${minutes ? ` · ${minutes} min` : ''}`
}

/** Up to four covers in one square. */
function Mosaic({ songs }) {
  const art = [...new Set(songs.map((s) => toTrack(s).image).filter(Boolean))].slice(0, 4)
  if (art.length < 4) return <Cover src={art[0]} alt="" sizes="64px" className="size-12 shrink-0 !rounded-sf-md sm:size-16" />
  return (
    <div aria-hidden="true" className="grid size-12 shrink-0 grid-cols-2 sm:size-16 overflow-hidden rounded-sf-md">
      {art.map((src) => <Cover key={src} src={src} alt="" sizes="32px" className="!rounded-none" />)}
    </div>
  )
}

/** Songs from one answer. A playlist draft can also be renamed, trimmed and saved. */
export function SongResults({ message, index, userId }) {
  const { currentSong, isPlaying, playSong, togglePlay, addToQueue, createPlaylist } = usePlayer()
  const toast = useToast()
  const [failed, setFailed] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const { songs, isDraft: draft, playlistName = '', saving, savedId } = message
  const name = playlistName.trim()

  if (!songs.length) return null

  const shown = expanded ? songs : songs.slice(0, PREVIEW)

  const queueAll = () => {
    songs.forEach(addToQueue)
    toast.success(`${count(songs.length)} added to queue`)
  }

  const save = async () => {
    if (!name || saving) return
    setFailed(false)
    updateMessage(index, { saving: true })
    const created = await createPlaylist(userId, name, null, songs)
    updateMessage(index, { saving: false, savedId: created?._id })
    setFailed(!created)
  }

  return (
    <Surface level={1} className="sf-list-panel mt-3 overflow-hidden">
      <div className="flex items-center gap-2.5 p-3 sm:gap-3.5 sm:p-3.5">
        <Mosaic songs={songs} />
        <div className="min-w-0 flex-1">
          {draft ? (
            <input
              value={playlistName}
              onChange={(e) => updateMessage(index, { playlistName: e.target.value })}
              readOnly={!!savedId}
              maxLength={80}
              aria-label="Playlist name"
              className="sf-inline-search-input sf-assistant-draft-input w-full min-w-0 truncate !px-0 !py-0 text-base font-bold text-sf-fg"
            />
          ) : (
            <p className="truncate text-base font-bold text-sf-fg">Songs for you</p>
          )}
          <p className="text-xs tabular-nums text-sf-fg-muted">{draft && 'Playlist · '}{summary(songs)}</p>
        </div>
        <IconButton icon={ListPlus} label="Add all to queue" title="Add all to queue" onClick={queueAll} />
        <button
          type="button"
          aria-label="Play all"
          title="Play all"
          onClick={() => playSong(songs[0], songs)}
          className={cn('grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-sf-primary text-sf-on-primary shadow-sf-2 sf-transition hover:scale-105', FOCUS_RING)}
        >
          <Play size={17} fill="currentColor" aria-hidden="true" className="translate-x-px" />
        </button>
      </div>

      <div className="border-t border-sf-border p-1.5">
        {shown.map((s, i) => (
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

      {(draft || songs.length > PREVIEW) && (
        <div className="flex min-h-12 items-center justify-between gap-2 border-t border-sf-border px-2">
          {songs.length > PREVIEW ? (
            <Button size="sm" variant="ghost" icon={ChevronDown} aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className={expanded ? '[&_svg]:rotate-180' : ''}>
              {expanded ? 'Show less' : `Show all ${songs.length}`}
            </Button>
          ) : <span />}
          {draft && (savedId ? (
            <p role="status" className="flex items-center gap-1.5 pr-2 text-xs text-sf-fg-muted">
              <Check size={13} aria-hidden="true" className="text-sf-accent" /> Saved
              <Link to={`/playlist/${savedId}`} className={cn('rounded font-semibold text-sf-accent hover:underline', FOCUS_RING)}>Open</Link>
            </p>
          ) : (
            <Button size="sm" variant="secondary" loading={saving} disabled={!name} onClick={save}>Save playlist</Button>
          ))}
        </div>
      )}
      {failed && <p role="alert" className="px-4 pb-3 text-xs text-sf-danger">Couldn’t save the playlist. Try again.</p>}
    </Surface>
  )
}
