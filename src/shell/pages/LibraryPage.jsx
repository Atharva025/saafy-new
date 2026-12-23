import { useMemo, useState } from 'react'
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { Heart, History, Plus, ListMusic, Download, SearchX, Play, Shuffle } from 'lucide-react'
import { Button, Tabs, Surface, TrackRow, MediaCard, EmptyState, Cover, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { toTrack } from '../track'
import { playlistCover, LIKED_ID } from '../playlistArt'
import { usePlaySet } from '../usePlaySet'
import { ListTools } from '../ListTools'
import { useSongList, SONG_SORTS } from '../useSongList'

const TABS = [
  { id: 'playlists', label: 'Playlists' },
  { id: 'liked', label: 'Liked songs' },
  { id: 'history', label: 'History' },
]

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const songsOf = (playlist) => (playlist?.songs || []).map((s) => s.song || s)
const lengthOf = (songs) => {
  const minutes = Math.round(songs.reduce((n, s) => n + (Number(s.duration) || 0), 0) / 60)
  if (!minutes) return ''
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr ${minutes % 60} min`
}
// phones: two equal columns; wider screens: as many as fit
const GRID = '-mx-2.5 grid grid-cols-2 gap-y-2 md:grid-cols-[repeat(auto-fill,minmax(172px,1fr))] md:gap-1'

/** Up to four covers in a square; one cover when there are fewer. */
function Collage({ songs }) {
  const images = [...new Set(songs.map((s) => toTrack(s).image).filter(Boolean))].slice(0, 4)
  if (images.length < 4) return <Cover src={images[0]} alt="" sizes="160px" className="!size-full" />
  return (
    <div className="grid size-full grid-cols-2 overflow-hidden rounded-sf-md">
      {images.map((src) => <Cover key={src} src={src} alt="" sizes="80px" className="!rounded-none" />)}
    </div>
  )
}

/** The panel above Liked songs and History: artwork, totals, Play and Shuffle. */
function CollectionHeader({ title, art, songs }) {
  const { playAll, shuffleAll } = usePlaySet(songs)
  const length = lengthOf(songs)
  return (
    <Surface level={1} className="mb-4 flex items-center gap-4 p-3.5 sm:gap-5 sm:p-4">
      <div className="size-24 shrink-0 shadow-sf-2 sm:size-32">{art}</div>
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-xl font-bold text-sf-fg sm:text-2xl">{title}</h2>
        <p className="mt-0.5 text-sm text-sf-fg-muted">{plural(songs.length, 'song')}{length && ` · ${length}`}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="primary" size="sm" icon={Play} onClick={playAll} disabled={!songs.length}>Play</Button>
          <Button variant="secondary" size="sm" icon={Shuffle} onClick={shuffleAll} disabled={songs.length < 2}>Shuffle</Button>
        </div>
      </div>
    </Surface>
  )
}

function SongTable({ songs: all, empty, emptyIcon, label, art }) {
  const { currentSong, isPlaying, playSong, togglePlay } = usePlayer()
  const navigate = useNavigate()
  const { query, setQuery, sort, setSort, list: songs, filtered } = useSongList(all)
  return (
    <section className="sf-shelf" aria-label={label}>
      {all.length > 0 && <CollectionHeader title={label} songs={all} art={art} />}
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
  const { playlists = [], likedSongs = [], listeningHistory = [], playSong } = usePlayer()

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
      <header className="sf-page-head mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="sf-eyebrow">Your collection</p>
          <h1 className="sf-page-title mt-1.5">Your library</h1>
          <p className="mt-2 text-sm text-sf-fg-muted">
            {user
              ? `${plural(mine.length, 'playlist')} · ${plural(likedSongs.length, 'liked song')} · ${listeningHistory.length} recently played`
              : `${listeningHistory.length} recently played on this device`}
          </p>
        </div>
        {user && (
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button variant="secondary" size="sm" icon={Download} onClick={openImport}>Import from Spotify</Button>
            <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>New playlist</Button>
          </div>
        )}
      </header>
      <Tabs tabs={TABS} value={tab} onChange={setTab} label="Library sections" className="mb-5" />

      {signedOutNote}

      {user && tab === 'playlists' && (
        <section className="sf-shelf" aria-label="Your playlists">
          {mine.length > 4 && (
            <ListTools
              query={plQuery}
              onQuery={setPlQuery}
              sort={plSort}
              onSort={setPlSort}
              sorts={[{ id: 'recent', label: 'Recent' }, { id: 'name', label: 'Name A–Z' }, { id: 'size', label: 'Most songs' }]}
              placeholder="Filter playlists"
              shown={shownPlaylists.length}
              total={0}
            />
          )}
          {plQuery.trim() && !shownPlaylists.length && <p className="px-1 py-6 text-sm text-sf-fg-muted">No playlist matches “{plQuery.trim()}”.</p>}
          <div className={GRID}>
            {!plQuery.trim() && (
              <MediaCard
                image={playlistCover({ _id: LIKED_ID })}
                title="Liked songs"
                subtitle={plural(likedSongs.length, 'song')}
                onClick={() => setTab('liked')}
                onPlay={likedSongs.length ? () => playSong(likedSongs[0], likedSongs) : undefined}
                className="!w-full"
              />
            )}
            {shownPlaylists.map((p) => (
              <MediaCard
                key={p._id}
                image={playlistCover(p)}
                title={p.name}
                subtitle={`Playlist · ${plural(p.songs?.length || 0, 'song')}`}
                onClick={() => navigate(`/playlist/${p._id}`)}
                onPlay={p.songs?.length ? () => { const list = songsOf(p); playSong(list[0], list) } : undefined}
                className="!w-full"
              />
            ))}
            {!plQuery.trim() && (
              <button type="button" onClick={openCreate} className={cn('group flex cursor-pointer flex-col self-start rounded-sf-lg p-2.5 text-left', FOCUS_RING)}>
                <span className="grid aspect-square w-full place-items-center rounded-sf-md border border-dashed border-sf-border bg-sf-surface-2/60 text-sf-fg-muted sf-transition group-hover:border-sf-accent group-hover:text-sf-accent">
                  <Plus size={28} aria-hidden="true" />
                </span>
                <span className="mt-2.5 text-[13px] font-semibold text-sf-fg">New playlist</span>
                <span className="mt-0.5 text-xs text-sf-fg-muted">Start from scratch</span>
              </button>
            )}
          </div>
        </section>
      )}

      {user && tab === 'liked' && (
        <SongTable songs={likedSongs} label="Liked songs" art={<Cover src={playlistCover({ _id: LIKED_ID })} alt="" sizes="160px" className="!size-full" />} emptyIcon={Heart} empty="Songs you like will show up here" />
      )}
      {tab === 'history' && (
        <SongTable songs={listeningHistory} label="Recently played" art={<Collage songs={listeningHistory} />} emptyIcon={History} empty="Nothing played yet" />
      )}
    </div>
  )
}
