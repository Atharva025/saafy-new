import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { History, SearchX, X } from 'lucide-react'
import { Surface, TrackRow, Skeleton, Shelf, MediaCard, Button, EmptyState, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { searchSongs, searchArtists, searchAlbums, searchPlaylists } from '@/lib/api'
import { PublicPlaylistCard } from '../publicPlaylist'
import { SearchStart } from '../SearchStart'
import { ErrorState } from '../ErrorState'
import { toTrack, coverOf } from '../track'
import { BASE } from '../nav'

const SUGGESTIONS = ['Arijit Singh', 'A.R. Rahman', 'Diljit Dosanjh', 'Shreya Ghoshal', 'Lofi', 'Romantic', 'Party', '90s Bollywood', 'Marathi', 'Punjabi']
const RECENT_KEY = 'saafy_recent_searches'
const readRecent = () => {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || [] } catch { return [] }
}

function Chips({ title, items, icon: Icon, onPick, action }) {
  return (
    <section aria-label={title} className="sf-chip-section mb-8 phone:mb-4">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="sf-section-title">{title}</h2>
        {action}
      </div>
      <div className="sf-chip-row flex flex-wrap gap-2">
        {items.map((item) => (
          <button key={item} type="button" onClick={() => onPick(item)} className={cn('sf-chip', FOCUS_RING)}>
            {Icon && <Icon size={14} aria-hidden="true" className="text-sf-fg-muted" />}
            {item}
          </button>
        ))}
      </div>
    </section>
  )
}

export default function SearchPage() {
  const [params, setParams] = useSearchParams()
  const q = (params.get('q') || '').trim()
  const navigate = useNavigate()
  const [extra, setExtra] = useState({ artists: [], albums: [], playlists: [] })
  const { currentSong, isPlaying, playSong, togglePlay } = usePlayer()
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState({ loading: false, error: null, songs: [] })

  useEffect(() => {
    if (!q) { setState({ loading: false, error: null, songs: [] }); return undefined }
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: null }))
    searchSongs(q, 0, 30)
      .then((res) => {
        if (cancelled) return
        if (res?.success === false) setState({ loading: false, error: res.error || 'Search failed', songs: [] })
        else setState({ loading: false, error: null, songs: res?.data?.results || [] })
      })
      .catch(() => !cancelled && setState({ loading: false, error: 'Search failed. Check your connection.', songs: [] }))
    return () => { cancelled = true }
  }, [q, attempt])

  useEffect(() => {
    setExtra({ artists: [], albums: [], playlists: [] })
    if (!q) return undefined
    let cancelled = false
    Promise.allSettled([searchArtists(q, 0, 10), searchAlbums(q, 0, 10), searchPlaylists(q, 0, 10)]).then(([a, b, c]) => {
      if (cancelled) return
      setExtra({
        artists: a.status === 'fulfilled' ? a.value?.data?.results || [] : [],
        albums: b.status === 'fulfilled' ? b.value?.data?.results || [] : [],
        playlists: c.status === 'fulfilled' ? c.value?.data?.results || [] : [],
      })
    })
    return () => { cancelled = true }
  }, [q])

  const { loading, error, songs } = state
  const [recent, setRecent] = useState(readRecent)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => { setShowAll(false) }, [q])

  // remember searches that returned something
  useEffect(() => {
    if (loading || !q || !songs.length) return
    setRecent((list) => {
      const next = [q, ...list.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8)
      localStorage.setItem(RECENT_KEY, JSON.stringify(next))
      return next
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songs, loading])

  const pick = (term) => navigate(`${BASE}/search?q=${encodeURIComponent(term)}`)
  const clearRecent = () => { localStorage.removeItem(RECENT_KEY); setRecent([]) }
  const artists = extra.artists.filter((a) => coverOf(a))
  const counts = { songs: songs.length, artists: artists.length, albums: extra.albums.length, playlists: extra.playlists.length }
  const FILTERS = [['all', 'All'], ['songs', 'Songs'], ['artists', 'Artists'], ['albums', 'Albums'], ['playlists', 'Playlists']]
  const type = FILTERS.some(([k]) => k === params.get('type')) ? params.get('type') : 'all'
  const setType = (k) => setParams((p) => { const n = new URLSearchParams(p); if (k === 'all') n.delete('type'); else n.set('type', k); return n }, { replace: true })
  const show = (k) => type === 'all' || type === k
  const onlySongs = type === 'songs'

  return (
    <div className="sf-search-page">
      <header className="sf-search-header mb-8 phone:sr-only">
        <p className="sf-eyebrow">{q ? 'Search results' : 'Discover music'}</p>
        <h1 className="sf-page-title mt-1.5">
          {q ? (
            <>
              <span className="text-sf-fg-muted font-semibold">“</span>
              {q}
              <span className="text-sf-fg-muted font-semibold">”</span>
            </>
          ) : (
            'Search'
          )}
        </h1>
        {q && !loading && songs.length > 0 && (
          <p className="mt-2 text-sm text-sf-fg-muted">
            {songs.length} song{songs.length === 1 ? '' : 's'}
            {(artists.length > 0 || extra.albums.length > 0 || extra.playlists.length > 0) && ' · albums, artists, and playlists below'}
          </p>
        )}
      </header>

      {q && !error && (songs.length > 0 || artists.length + extra.albums.length + extra.playlists.length > 0) && (
        <div role="group" aria-label="Filter results" className="sf-chip-row sf-filter-row -mt-3 mb-6 flex flex-wrap gap-2 phone:mt-1 phone:mb-3">
          {FILTERS.filter(([k]) => k === 'all' || counts[k] > 0).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={type === k} onClick={() => setType(k)} className={cn('sf-chip', FOCUS_RING)}>
              {label}{k !== 'all' && <span className="ml-1.5 text-xs tabular-nums opacity-70">{counts[k]}</span>}
            </button>
          ))}
        </div>
      )}

      {!q && (
        <>
          {recent.length > 0 && (
            <Chips title="Recent searches" items={recent} icon={History} onPick={pick} action={<Button variant="ghost" size="sm" icon={X} onClick={clearRecent}>Clear</Button>} />
          )}
          <Chips title="Try searching for" items={SUGGESTIONS} onPick={pick} />
          <SearchStart />
        </>
      )}

      {loading && (
        <div className="space-y-2" aria-busy="true" aria-label="Loading results">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2">
              <Skeleton className="size-10" />
              <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-1/3" /><Skeleton className="h-3 w-1/5" /></div>
            </div>
          ))}
        </div>
      )}

      {error && !loading && <ErrorState title="Search didn't load" message={error} onRetry={() => setAttempt((a) => a + 1)} className="mb-6" />}

      {q && !loading && !error && songs.length === 0 && (
        <EmptyState icon={SearchX} title={`No songs found for “${q}”`} action={<Button variant="secondary" onClick={() => navigate(`${BASE}/search`)}>Browse suggestions</Button>}>
          Check the spelling, or try the artist or album name.
        </EmptyState>
      )}

      {!loading && show('songs') && songs.length > 0 && (
        <section aria-label="Songs" className="sf-shelf mb-6">
          <h2 className="sf-section-title mb-3">Songs</h2>
          <Surface level={1} className="sf-list-panel p-1.5">
            {(showAll || onlySongs ? songs : songs.slice(0, 5)).map((s, i) => (
              <TrackRow
                key={s.id}
                track={toTrack(s)}
                index={i}
                active={currentSong?.id === s.id}
                playing={currentSong?.id === s.id && isPlaying}
                onPlay={() => (currentSong?.id === s.id ? togglePlay() : playSong(s, songs))}
              />
            ))}
          </Surface>
          {songs.length > 5 && !onlySongs && (
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'Show fewer' : `Show all ${songs.length} songs`}
            </Button>
          )}
        </section>
      )}

      {!loading && show('artists') && artists.length > 0 && (
        <Shelf title="Artists">
          {artists.map((a) => (
            <MediaCard key={a.id} round image={coverOf(a)} title={a.name} subtitle="Artist" onClick={() => navigate(`${BASE}/artist/${a.id}`)} />
          ))}
        </Shelf>
      )}
      {!loading && show('albums') && extra.albums.length > 0 && (
        <Shelf title="Albums">
          {extra.albums.map((a) => (
            <MediaCard key={a.id} image={coverOf(a)} title={String(a.name || '').replace(/&quot;/g, '"').replace(/&amp;/g, '&')} subtitle={[a.year, 'Album'].filter(Boolean).join(' · ')} onClick={() => navigate(`${BASE}/album/${a.id}`)} />
          ))}
        </Shelf>
      )}

      {!loading && show('playlists') && extra.playlists.length > 0 && (
        <Shelf title="Playlists">
          {extra.playlists.map((p) => <PublicPlaylistCard key={p.id} playlist={p} />)}
        </Shelf>
      )}
    </div>
  )
}
