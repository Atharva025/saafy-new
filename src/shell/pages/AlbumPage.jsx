import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import { Surface, TrackRow } from '@/ui'
import { usePlayer } from '@/context/PlayerContext'
import { getAlbum, formatSongs } from '@/lib/api'
import { toTrack, coverOf } from '../track'
import { MediaHero, MediaHeroSkeleton } from '../MediaHero'
import { usePlaySet } from '../usePlaySet'

const decode = (s) => String(s || '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#039;/g, "'")

export default function AlbumPage() {
  const { id } = useParams()
  const { currentSong, isPlaying, togglePlay, playSong } = usePlayer()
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
      .catch(() => !cancelled && setState({ loading: false, error: 'Could not load this album.', album: null, songs: [] }))
    return () => { cancelled = true }
  }, [id])

  const { loading, error, album, songs } = state
  const { playAll, shuffleAll } = usePlaySet(songs)

  if (loading) return <MediaHeroSkeleton />
  if (error) {
    return (
      <Surface level={1} className="flex items-center gap-3 px-5 py-4 text-sm text-sf-fg-muted" role="alert">
        <AlertCircle size={20} aria-hidden="true" className="text-sf-danger" /> {error}
      </Surface>
    )
  }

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
      <Surface level={1} className="p-2">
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
