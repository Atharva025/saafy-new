import { useMemo, useState } from 'react'
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { Heart, Plus, ListMusic, Download } from 'lucide-react'
import { Button, Tabs, Surface, TrackRow, MediaCard } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { toTrack } from '../track'
import { playlistCover } from '../playlistArt'
import { ListTools } from '../ListTools'
import { useSongList, SONG_SORTS } from '../useSongList'

const TABS = [
  { id: 'playlists', label: 'Playlists' },
  { id: 'liked', label: 'Liked songs' },
  { id: 'history', label: 'History' },
]

function SongTable({ songs: all, empty, label }) {
  const { currentSong, isPlaying, playSong, togglePlay } = usePlayer()
  const { query, setQuery, sort, setSort, list: songs, filtered } = useSongList(all)
  return (
    <section className="sf-shelf" aria-label={label}>
      <h2 className="sf-section-title mb-3 px-1">{label}</h2>
      {all.length > 6 && (
        <ListTools query={query} onQuery={setQuery} sort={sort} onSort={setSort} sorts={SONG_SORTS} placeholder={`Filter ${label.toLowerCase()}`} shown={songs.length} total={all.length} />
      )}
      {!songs.length ? (
        <div className="sf-empty-state rounded-sf-xl border border-sf-border bg-sf-surface-2/60 px-6 py-10 text-center text-sm text-sf-fg-muted">
          {filtered ? `Nothing in ${label.toLowerCase()} matches “${query.trim()}”.` : empty}
        </div>
      ) : (
    <Surface level={1} className="sf-list-panel p-2 sm:p-2.5">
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
    </section>
  )
}

export default function LibraryPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, openAuth, openCreate, openImport } = useOutletContext()
  const { playlists = [], likedSongs = [], listeningHistory = [] } = usePlayer()

  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : user ? 'playlists' : 'history'
  const mine = useMemo(() => playlists.filter((p) => p._id && p.name && !p.isLikedSongs), [playlists])

  const [plQuery, setPlQuery] = useState('')
  const [plSort, setPlSort] = useState('recent')
  const shownPlaylists = useMemo(() => {
    const q = plQuery.trim().toLowerCase()
    let out = q ? mine.filter((p) => p.name.toLowerCase().includes(q)) : mine
    if (plSort === 'name') out = [...out].sort((a, b) => a.name.localeCompare(b.name))
    else if (plSort === 'size') out = [...out].sort((a, b) => (b.songs?.length || 0) - (a.songs?.length || 0))
    return out
  }, [mine, plQuery, plSort])

  const setTab = (id) => setParams({ tab: id })

  const signedOutNote = !user && tab !== 'history' && (
    <Surface level={1} className="sf-empty sf-empty-state flex flex-col items-center gap-3 px-6 py-12 text-center">
      <Heart size={28} aria-hidden="true" className="text-sf-fg-subtle" />
      <p className="max-w-sm text-sm text-sf-fg-muted">Sign in to see your playlists and liked songs on every device.</p>
      <Button variant="primary" onClick={openAuth}>Sign in</Button>
    </Surface>
  )

  return (
    <div className="sf-library-page">
      <header className="mb-6">
        <p className="sf-eyebrow">Your collection</p>
        <div className="mt-1.5 flex flex-wrap items-end justify-between gap-4">
          <h1 className="sf-page-title">Your library</h1>
          {tab === 'playlists' && user && (
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" size="sm" icon={Download} onClick={openImport}>Import from Spotify</Button>
              <Button variant="secondary" size="sm" icon={Plus} onClick={openCreate}>New playlist</Button>
            </div>
          )}
        </div>
      </header>
      <Tabs tabs={TABS} value={tab} onChange={setTab} label="Library sections" className="mb-6" />

      {signedOutNote}

      {user && tab === 'playlists' && (
        mine.length ? (
          <section className="sf-shelf" aria-label="Your playlists">
            <h2 className="sf-section-title mb-3 px-1">Playlists</h2>
            {mine.length > 4 && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <ListTools
                  className="mb-0 flex-1"
                  query={plQuery}
                  onQuery={setPlQuery}
                  sort={plSort}
                  onSort={setPlSort}
                  sorts={[{ id: 'recent', label: 'Recently added' }, { id: 'name', label: 'Name A–Z' }, { id: 'size', label: 'Most songs' }]}
                  placeholder="Filter playlists"
                  shown={shownPlaylists.length}
                  total={0}
                />
              </div>
            )}
          {!shownPlaylists.length && <p className="px-1 py-6 text-sm text-sf-fg-muted">No playlist matches “{plQuery.trim()}”.</p>}
          <div className="grid grid-cols-2 gap-3 min-[560px]:grid-cols-3 md:flex md:flex-wrap md:gap-1">
            {shownPlaylists.map((p) => (
              <MediaCard
                key={p._id}
                image={playlistCover(p)}
                title={p.name}
                subtitle={`Playlist · ${p.songs?.length || 0} songs`}
                onClick={() => navigate(`/playlist/${p._id}`)}
                className="max-md:!w-full"
              />
            ))}
          </div>
          </section>
        ) : (
          <Surface level={1} className="sf-empty sf-empty-state flex flex-col items-center gap-3 px-6 py-12 text-center">
            <ListMusic size={28} aria-hidden="true" className="text-sf-fg-subtle" />
            <p className="text-sm text-sf-fg-muted">You haven't created any playlists yet.</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" icon={Plus} onClick={openCreate}>Create playlist</Button>
              <Button variant="secondary" icon={Download} onClick={openImport}>Import from Spotify</Button>
            </div>
          </Surface>
        )
      )}

      {user && tab === 'liked' && (
        <SongTable songs={likedSongs} label="Liked songs" empty="Songs you like will show up here." />
      )}
      {tab === 'history' && (
        <SongTable songs={listeningHistory} label="Recently played" empty="Nothing played yet." />
      )}
    </div>
  )
}
