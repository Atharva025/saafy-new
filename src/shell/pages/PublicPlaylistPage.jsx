import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import { Surface, TrackRow } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { getPlaylist, formatSongs } from '@/lib/api'
import { toTrack, coverOf, playlistName } from '../track'
import { MediaHero, MediaHeroSkeleton } from '../MediaHero'
import { usePlaySet } from '../usePlaySet'

export default function PublicPlaylistPage() {
  const { id } = useParams()
  const { currentSong, isPlaying, playSong, togglePlay } = usePlayer()
  const [state, setState] = useState({ id: null, playlist: null, songs: [], error: null })

  useEffect(() => {
    let cancelled = false
    const fail = () => !cancelled && setState({ id, playlist: null, songs: [], error: 'Could not load this playlist.' })
    getPlaylist(id)
      .then((res) => {
        if (cancelled) return
        if (!res?.success || !res.data) return fail()
        setState({ id, playlist: res.data, songs: formatSongs(res.data.songs || []), error: null })
      })
      .catch(fail)
    return () => { cancelled = true }
  }, [id])

  const { playlist, songs, error } = state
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
        eyebrow="Public playlist"
        title={playlistName(playlist)}
        image={coverOf(playlist)}
        meta={[`${songs.length} ${songs.length === 1 ? 'song' : 'songs'}`, minutes ? `${minutes} min` : null].filter(Boolean).join(' · ')}
        onPlay={playAll}
        onShuffle={shuffleAll}
        disabled={!songs.length}
      />
      {songs.length === 0 ? (
        <p className="text-sm text-sf-fg-muted">This playlist has no songs.</p>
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
