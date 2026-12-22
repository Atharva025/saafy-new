import { useMemo, useState } from 'react'
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { Heart, History, Plus, ListMusic, Download, SearchX } from 'lucide-react'
import { Button, Tabs, Surface, TrackRow, MediaCard, EmptyState } from '@/ui'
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

function SongTable({ songs: all, empty, emptyIcon, label }) {
  const { currentSong, isPlaying, playSong, togglePlay } = usePlayer()
  const navigate = useNavigate()
  const { query, setQuery, sort, setSort, list: songs, filtered } = useSongList(all)
  return (
    <section className="sf-shelf" aria-label={label}>
      <h2 className="sf-section-title mb-3">{label}</h2>
      {all.length > 6 && (
        <ListTools query={query} onQuery={setQuery} sort={sort} onSort={setSort} sorts={SONG_SORTS} placeholder={`Filter ${label.toLowerCase()}`} shown={songs.length} total={all.length} />
      )}
      {!songs.length ? (
        filtered ? (
          <EmptyState icon={SearchX} title={`No matches for “${query.trim()}”`} action={<Button variant="secondary" onClick={() => setQuery('')}>Clear filter</Button>} />
        ) : (
          <EmptyState icon={emptyIcon} title={empty} action={<Button variant="secondary" onClick={() => navigate('/search')}>Find songs</Button>} />
        )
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
    <EmptyState icon={tab === 'liked' ? Heart : ListMusic} title={tab === 'liked' ? 'Sign in to see your liked songs' : 'Sign in to see your playlists'} action={<Button variant="primary" onClick={openAuth}>Sign in</Button>}>
      Your library stays the same on every device.
    </EmptyState>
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
            <h2 className="sf-section-title mb-3">Playlists</h2>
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
          <div className="-mx-2.5 grid grid-cols-2 gap-y-2 min-[560px]:grid-cols-3 md:flex md:flex-wrap md:gap-1">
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
          <EmptyState
            icon={ListMusic}
            title="No playlists yet"
            action={(
              <>
                <Button variant="primary" icon={Plus} onClick={openCreate}>Create playlist</Button>
                <Button variant="secondary" icon={Download} onClick={openImport}>Import from Spotify</Button>
              </>
            )}
          >
            Start one from scratch, or bring over the ones you already have.
          </EmptyState>
        )
      )}

      {user && tab === 'liked' && (
        <SongTable songs={likedSongs} label="Liked songs" emptyIcon={Heart} empty="Songs you like will show up here" />
      )}
      {tab === 'history' && (
        <SongTable songs={listeningHistory} label="Recently played" emptyIcon={History} empty="Nothing played yet" />
      )}
    </div>
  )
}
