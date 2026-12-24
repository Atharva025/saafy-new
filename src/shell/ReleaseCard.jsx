import { useNavigate } from 'react-router-dom'
import { MediaCard } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { formatSongs, getAlbum } from '@/lib/api'
import { releaseDay } from './newReleases'

/** An album or single from an artist you follow. */
export function ReleaseCard({ release, className }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { currentSong, isPlaying, playSong, togglePlay } = usePlayer()
  const active = String(currentSong?.album?.id || '') === release.id

  const play = async () => {
    if (active) { togglePlay(); return }
    const songs = await getAlbum(release.id).then((r) => formatSongs(r?.data?.songs)).catch(() => [])
    if (songs.length) playSong(songs[0], songs)
    else toast.error("Couldn't play that release. Try again.")
  }
  return (
    <MediaCard
      image={release.image}
      title={release.name}
      subtitle={`${releaseDay(release.date)} · ${release.by.join(', ')}`}
      active={active}
      playing={isPlaying}
      onClick={() => navigate(`/album/${release.id}`)}
      onPlay={play}
      className={className}
    />
  )
}
