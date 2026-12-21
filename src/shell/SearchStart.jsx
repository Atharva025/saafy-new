import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Surface, TrackRow, Shelf, MediaCard, Skeleton } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { searchArtists, searchPlaylists } from '@/lib/api'
import { getThemedContent } from '@/lib/discovery'
import { isImitation } from '@/lib/isImitation'
import { toTrack, coverOf } from './track'
import { PublicPlaylistCard } from './publicPlaylist'

const ARTISTS = ['Arijit Singh', 'Shreya Ghoshal', 'A.R. Rahman', 'Diljit Dosanjh', 'Pritam', 'Sonu Nigam', 'Ajay-Atul', 'Sunidhi Chauhan', 'Badshah', 'Lata Mangeshkar']
const PLAYLIST_QUERIES = ['romantic', 'party', '90s', 'lofi']
const results = (r) => (r.status === 'fulfilled' ? r.value?.data?.results || [] : [])

const findArtist = async (name) => {
  const res = await searchArtists(name, 0, 5)
  return (res?.data?.results || []).find((a) => a.name?.toLowerCase() === name.toLowerCase() && coverOf(a))
}

/** What Search shows before anything is typed. Each block appears as its data arrives. */
export function SearchStart() {
  const navigate = useNavigate()
  const { currentSong, isPlaying, playSong, togglePlay } = usePlayer()
  const [songs, setSongs] = useState(null)
  const [artists, setArtists] = useState(null)
  const [playlists, setPlaylists] = useState([])

  useEffect(() => {
    let alive = true
    getThemedContent('trending', 12)
      .then((r) => alive && setSongs(r?.songs || []))
      .catch(() => alive && setSongs([]))
    Promise.allSettled(ARTISTS.map(findArtist)).then((list) => {
      if (alive) setArtists(list.map((r) => r.value).filter(Boolean))
    })
    Promise.allSettled(PLAYLIST_QUERIES.map((q) => searchPlaylists(q, 0, 4))).then((list) => {
      if (!alive) return
      setPlaylists([...new Map(list.flatMap(results).filter((p) => !isImitation(p)).map((p) => [p.id, p])).values()])
    })
    return () => { alive = false }
  }, [])

  const top = (songs || []).slice(0, 6)

  return (
    <>
      {artists === null ? (
        <div className="mb-6 flex gap-4 overflow-hidden" aria-busy="true" aria-label="Loading artists">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} round className="size-36 shrink-0" />)}
        </div>
      ) : artists.length > 0 && (
        <Shelf title="Popular artists">
          {artists.map((a) => (
            <MediaCard key={a.id} round image={coverOf(a)} title={a.name} subtitle="Artist" onClick={() => navigate(`/artist/${a.id}`)} />
          ))}
        </Shelf>
      )}

      {(songs === null || top.length > 0) && (
        <section aria-label="Trending songs" className="sf-shelf py-4">
          <h2 className="sf-section-title mb-3 px-1">Trending songs</h2>
          {songs === null ? (
            <Skeleton className="h-72 w-full !rounded-sf-lg" />
          ) : (
            <Surface level={1} className="sf-list-panel grid grid-cols-1 gap-x-4 p-1.5 xl:grid-cols-2">
              {top.map((s, i) => (
                <TrackRow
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
          )}
        </section>
      )}

      {playlists.length > 0 && (
        <Shelf title="Playlists">
          {playlists.map((p) => <PublicPlaylistCard key={p.id} playlist={p} />)}
        </Shelf>
      )}
    </>
  )
}
