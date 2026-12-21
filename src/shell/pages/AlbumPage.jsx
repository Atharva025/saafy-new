import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Surface, TrackRow } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { getAlbum, formatSongs } from '@/lib/api'
import { toTrack, coverOf } from '../track'
import { MediaHero, MediaHeroSkeleton } from '../MediaHero'
import { ErrorState } from '../ErrorState'
import { usePlaySet } from '../usePlaySet'

const decode = (s) => String(s || '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#039;/g, "'")

export default function AlbumPage() {
  const { id } = useParams()
  const { currentSong, isPlaying, togglePlay, playSong } = usePlayer()
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState({ loading: true, error: null, album: null, songs: [] })

  useEffect(() => {
    let cancelled = false
    setState({ loading: true, error: null, album: null, songs: [] })
    getAlbum(id)
      .then((res) => {
        if (cancelled) return
        if (!res?.success || !res.data) return setState({ loading: false, error: res?.error || 'Album not found', album: null, songs: [] })
        setState({ loading: false, error: null, album: res.data, songs: formatSongs(res.data.songs || []) })
      })
      .catch(() => !cancelled && setState({ loading: false, error: 'Check your connection and try again.', album: null, songs: [] }))
    return () => { cancelled = true }
  }, [id, attempt])

  const { loading, error, album, songs } = state
  const { playAll, shuffleAll } = usePlaySet(songs)

  if (loading) return <MediaHeroSkeleton />
  if (error) return <ErrorState title="Couldn't load this album" message={error} onRetry={() => setAttempt((a) => a + 1)} />

  const artists = (album.artists?.primary || []).map((a) => String(a.name).trim()).join(', ')
  const minutes = Math.round(songs.reduce((n, s) => n + (s.duration || 0), 0) / 60)
  const meta = [artists, album.year, `${songs.length} ${songs.length === 1 ? 'song' : 'songs'}`, minutes ? `${minutes} min` : null].filter(Boolean).join(' · ')

  return (
    <div>
      <MediaHero
        eyebrow="Album"
        title={decode(album.name)}
        image={coverOf(album)}
        meta={meta}
        onPlay={playAll}
        onShuffle={shuffleAll}
        disabled={!songs.length}
      />
      <Surface level={1} className="sf-list-panel p-1.5">
        {songs.map((s, i) => (
          <TrackRow
            showCover={false}
            key={s.id}
            track={toTrack(s)}
            index={i}
            showAlbum={false}
            active={currentSong?.id === s.id}
            playing={currentSong?.id === s.id && isPlaying}
            onPlay={() => (currentSong?.id === s.id ? togglePlay() : playSong(s, songs))}
          />
        ))}
      </Surface>
    </div>
  )
}
