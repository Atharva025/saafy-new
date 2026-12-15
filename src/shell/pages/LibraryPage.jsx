import { useMemo } from 'react'
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { Heart, Plus, ListMusic, Download } from 'lucide-react'
import { Button, Tabs, Surface, TrackRow, MediaCard } from '@/ui'
import { usePlayer } from '@/context/PlayerContext'
import { toTrack } from '../track'
import { playlistCover } from '../playlistArt'

const TABS = [
  { id: 'playlists', label: 'Playlists' },
  { id: 'liked', label: 'Liked songs' },
  { id: 'history', label: 'History' },
]

function SongTable({ songs, empty }) {
  const { currentSong, isPlaying, playSong, togglePlay } = usePlayer()
  if (!songs.length) return <p className="py-8 text-sm text-sf-fg-muted">{empty}</p>
  return (
    <Surface level={1} className="p-2">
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
  )
}

export default function LibraryPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, openAuth, openCreate, openImport } = useOutletContext()
  const { playlists = [], likedSongs = [], listeningHistory = [] } = usePlayer()

  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : user ? 'playlists' : 'history'
  const mine = useMemo(() => playlists.filter((p) => p._id && p.name && !p.isLikedSongs), [playlists])

  const setTab = (id) => setParams({ tab: id })

  const signedOutNote = !user && tab !== 'history' && (
    <Surface level={1} className="sf-empty flex flex-col items-center gap-3 px-6 py-12 text-center">
      <Heart size={28} aria-hidden="true" className="text-sf-fg-subtle" />
      <p className="max-w-sm text-sm text-sf-fg-muted">Sign in to see your playlists and liked songs on every device.</p>
      <Button variant="primary" onClick={openAuth}>Sign in</Button>
    </Surface>
  )

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="sf-page-title">Your library</h1>
        {tab === 'playlists' && (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" size="sm" icon={Download} onClick={openImport}>Import from Spotify</Button>
            <Button variant="secondary" size="sm" icon={Plus} onClick={openCreate}>New playlist</Button>
          </div>
        )}
      </div>
      <Tabs tabs={TABS} value={tab} onChange={setTab} label="Library sections" className="mb-6" />

      {signedOutNote}

      {user && tab === 'playlists' && (
        mine.length ? (
          <div className="flex flex-wrap gap-1">
            {mine.map((p) => (
              <MediaCard
                key={p._id}
                image={playlistCover(p)}
                title={p.name}
                subtitle={`Playlist · ${p.songs?.length || 0} songs`}
                onClick={() => navigate(`/playlist/${p._id}`)}
              />
            ))}
          </div>
        ) : (
          <Surface level={1} className="sf-empty flex flex-col items-center gap-3 px-6 py-12 text-center">
            <ListMusic size={28} aria-hidden="true" className="text-sf-fg-subtle" />
            <p className="text-sm text-sf-fg-muted">You haven't created any playlists yet.</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" icon={Plus} onClick={openCreate}>Create playlist</Button>
              <Button variant="secondary" icon={Download} onClick={openImport}>Import from Spotify</Button>
            </div>
          </Surface>
        )
      )}

      {user && tab === 'liked' && <SongTable songs={likedSongs} empty="Songs you like will show up here." />}
      {tab === 'history' && <SongTable songs={listeningHistory} empty="Nothing played yet." />}
    </div>
  )
}
