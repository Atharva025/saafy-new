import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import { Surface, TrackRow } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { getSharedPlaylist } from '@/lib/api'
import { toTrack } from '../track'
import { playlistCover } from '../playlistArt'
import { MediaHero, MediaHeroSkeleton } from '../MediaHero'
import { usePlaySet } from '../usePlaySet'

/** A playlist its owner chose to share. Works without signing in. */
export default function SharedPlaylistPage() {
  const { id } = useParams()
  const { currentSong, isPlaying, playSong, togglePlay } = usePlayer()
  const [state, setState] = useState({ id: null, playlist: null, error: null })

  useEffect(() => {
    let cancelled = false
    getSharedPlaylist(id).then((res) => {
      if (cancelled) return
      setState(res?.success ? { id, playlist: res.playlist, error: null } : { id, playlist: null, error: res?.error || 'Could not load this playlist.' })
    })
    return () => { cancelled = true }
  }, [id])

  const { playlist, error } = state
  const songs = (playlist?.songs || []).map((s) => s.song || s)
  const { playAll, shuffleAll } = usePlaySet(songs)

  if (state.id !== id) return <MediaHeroSkeleton />
  if (error) {
    return (
      <Surface level={1} className="flex items-center gap-3 px-5 py-4 text-sm text-sf-fg-muted" role="alert">
        <AlertCircle size={20} aria-hidden="true" className="text-sf-danger" /> {error}
      </Surface>
    )
  }

  const minutes = Math.round(songs.reduce((n, s) => n + (Number(s.duration) || 0), 0) / 60)
  return (
    <div>
      <MediaHero
        eyebrow={playlist.owner ? `Shared by ${playlist.owner}` : 'Shared playlist'}
        title={playlist.name}
        image={playlistCover(playlist)}
        description={playlist.description}
        meta={[`${songs.length} ${songs.length === 1 ? 'song' : 'songs'}`, minutes ? `${minutes} min` : null].filter(Boolean).join(' · ')}
        onPlay={playAll}
        onShuffle={shuffleAll}
        disabled={!songs.length}
      />
      {songs.length === 0 ? (
        <p className="text-sm text-sf-fg-muted">This playlist has no songs yet.</p>
      ) : (
        <Surface level={1} className="sf-list-panel p-1.5">
          {songs.map((s, i) => (
            <TrackRow
              key={`${s.id}-${i}`}
              track={toTrack(s)}
              index={i}
              active={currentSong?.id === s.id}
              playing={currentSong?.id === s.id && isPlaying}
              onPlay={() => (currentSong?.id === s.id ? togglePlay() : playSong(s, songs))}
            />
          ))}
        </Surface>
      )}
    </div>
  )
}
