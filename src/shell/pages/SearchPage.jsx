import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, History, X } from 'lucide-react'
import { Surface, TrackRow, Skeleton, Shelf, MediaCard, Button, cn, FOCUS_RING } from '@/ui'
import { usePlayer } from '@/context/PlayerContext'
import { searchSongs, searchArtists, searchAlbums, searchPlaylists } from '@/lib/api'
import { PublicPlaylistCard } from '../publicPlaylist'
import { SearchStart } from '../SearchStart'
import { toTrack, coverOf } from '../track'
import { BASE } from '../nav'

const SUGGESTIONS = ['Arijit Singh', 'A.R. Rahman', 'Diljit Dosanjh', 'Shreya Ghoshal', 'Lofi', 'Romantic', 'Party', '90s Bollywood', 'Marathi', 'Punjabi']
const RECENT_KEY = 'saafy_recent_searches'
const readRecent = () => {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || [] } catch { return [] }
}

function Chips({ title, items, icon: Icon, onPick, action }) {
  return (
    <section aria-label={title} className="mb-8">
      <div className="mb-3 flex items-center justify-between px-1">
        <h2 className="sf-section-title">{title}</h2>
        {action}
      </div>
      <div className="flex flex-wrap gap-2">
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
  const [params] = useSearchParams()
  const q = (params.get('q') || '').trim()
  const navigate = useNavigate()
  const [extra, setExtra] = useState({ artists: [], albums: [], playlists: [] })
  const { currentSong, isPlaying, playSong, togglePlay } = usePlayer()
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
  }, [q])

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

  return (
    <div>
      <h1 className="mb-8 sf-page-title">{q ? <>Results for “{q}”</> : 'Search'}</h1>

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

      {error && !loading && (
        <Surface level={1} className="flex items-center gap-3 px-5 py-4 text-sm text-sf-fg-muted" role="alert">
          <AlertCircle size={20} aria-hidden="true" className="text-sf-danger" /> {error}
        </Surface>
      )}

      {q && !loading && !error && songs.length === 0 && (
        <p className="text-sm text-sf-fg-muted">No songs found for “{q}”. Try a different spelling.</p>
      )}

      {!loading && songs.length > 0 && (
        <section aria-label="Songs" className="mb-6">
          <h2 className="sf-section-title mb-2 px-1">Songs</h2>
          <Surface level={1} className="p-2">
            {(showAll ? songs : songs.slice(0, 5)).map((s, i) => (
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
          {songs.length > 5 && (
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'Show fewer' : `Show all ${songs.length} songs`}
            </Button>
          )}
        </section>
      )}

      {!loading && artists.length > 0 && (
        <Shelf title="Artists">
          {artists.map((a) => (
            <MediaCard key={a.id} round image={coverOf(a)} title={a.name} subtitle="Artist" onClick={() => navigate(`${BASE}/artist/${a.id}`)} />
          ))}
        </Shelf>
      )}
      {!loading && extra.albums.length > 0 && (
        <Shelf title="Albums">
          {extra.albums.map((a) => (
            <MediaCard key={a.id} image={coverOf(a)} title={String(a.name || '').replace(/&quot;/g, '"').replace(/&amp;/g, '&')} subtitle={[a.year, 'Album'].filter(Boolean).join(' · ')} onClick={() => navigate(`${BASE}/album/${a.id}`)} />
          ))}
        </Shelf>
      )}

      {!loading && extra.playlists.length > 0 && (
        <Shelf title="Playlists">
          {extra.playlists.map((p) => <PublicPlaylistCard key={p.id} playlist={p} />)}
        </Shelf>
      )}
    </div>
  )
}
