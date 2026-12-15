import { useNavigate } from 'react-router-dom'
import { MediaCard } from '@/ui'
import { coverOf, playlistName } from './track'

/** A playlist published on the music source (not one of the user's own). */
export function PublicPlaylistCard({ playlist }) {
  const navigate = useNavigate()
  const count = Number(playlist.songCount)
  return (
    <MediaCard
      image={coverOf(playlist)}
      title={playlistName(playlist)}
      subtitle={count ? `Playlist · ${count} songs` : 'Playlist'}
      onClick={() => navigate(`/public-playlist/${playlist.id}`)}
    />
  )
}
