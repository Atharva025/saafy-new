import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CloudOff, Play, Search, SearchX, X } from 'lucide-react'
import { Button, Cover, Skeleton, EmptyState, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { searchArtists, getArtistSongs } from '@/lib/api'
import { coverOf, toTrack } from '../track'

const GROUPS = {
  Bollywood: ['Arijit Singh', 'A.R. Rahman', 'Pritam', 'Atif Aslam', 'Jubin Nautiyal', 'Shreya Ghoshal', 'Anirudh Ravichander', 'KK'],
  International: ['Dua Lipa', 'The Weeknd', 'Ed Sheeran', 'Taylor Swift', 'Post Malone'],
  Punjabi: ['AP Dhillon', 'Sidhu Moosewala', 'Diljit Dosanjh', 'Karan Aujla', 'Neha Kakkar'],
  'Sufi and classical': ['Rahat Fateh Ali Khan', 'Hariharan', 'Nusrat Fateh Ali Khan'],
  'Hip-hop': ['Badshah', 'DIVINE', 'KRSNA'],
}

const MORE_GROUPS = {
  Bollywood: ['Armaan Malik', 'Sonu Nigam', 'Udit Narayan', 'Sunidhi Chauhan', 'Mohit Chauhan'],
  International: ['Billie Eilish', 'Bruno Mars', 'Coldplay'],
  Punjabi: ['Guru Randhawa', 'Hardy Sandhu'],
  'Hip-hop': ['Raftaar', 'MC Stan'],
}

const FILTERS = ['All', ...Object.keys(GROUPS)]

const plain = (name) => String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '')

/** The source often ranks another entry first, so prefer the exact name. */
function bestMatch(results = [], name) {
  return results.find((a) => plain(a.name) === plain(name)) || results.find((a) => !/[,&]| and /i.test(a.name))
}

/** Best match for each name; names that fail to load are skipped. */
async function lookUp(entries) {
  const results = await Promise.allSettled(entries.map(([name]) => searchArtists(name, 0, 10)))
  return results.flatMap((r, i) => {
    const artist = r.status === 'fulfilled' ? bestMatch(r.value?.data?.results, entries[i][0]) : null
    return artist ? [{ ...artist, group: entries[i][1] }] : []
  })
}

const entriesOf = (groups) => Object.entries(groups).flatMap(([group, names]) => names.map((n) => [n, group]))

const unique = (list) => {
  const seen = new Set()
  return list.filter((a) => !seen.has(a.id) && seen.add(a.id))
}

/** The source's stock camera/microphone pictures count as no photo. */
const photoOf = (artist) => {
  const src = coverOf(artist)
  return src?.includes('artist-default') ? '' : src
}

function ArtistTile({ artist, onPlay }) {
  const name = toTrack({ name: artist.name }).title
  return (
    <li className="sf-artist-tile group relative">
      <Link to={`/artist/${artist.id}`} className={cn('block rounded-sf-md text-center', FOCUS_RING)}>
        <Cover src={photoOf(artist)} sizes="(max-width: 767px) 45vw, 220px" round className="w-full" />
        <span className="mt-3 block truncate text-sm font-medium group-hover:underline">{name}</span>
      </Link>
      {/* overlay matches the square artwork, so the button sits on its lower right */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex aspect-square items-end justify-end p-1">
        <button
          type="button"
          onClick={() => onPlay(artist)}
          aria-label={`Play top songs by ${name}`}
          className={cn('pointer-events-auto grid size-11 cursor-pointer place-items-center rounded-full bg-sf-primary text-sf-on-primary opacity-0 sf-transition group-hover:opacity-100 focus-visible:opacity-100 touch:hidden', FOCUS_RING)}
        >
          <Play size={18} fill="currentColor" aria-hidden="true" />
        </button>
      </div>
    </li>
  )
}

function ArtistGrid({ artists, onPlay }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-x-4 gap-y-8 phone:grid-cols-3 phone:gap-x-3 phone:gap-y-5">
      {artists.map((a) => <ArtistTile key={a.id} artist={a} onPlay={onPlay} />)}
    </ul>
  )
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-x-4 gap-y-8 phone:grid-cols-3 phone:gap-x-3 phone:gap-y-5" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i}>
          <Skeleton className="aspect-square w-full !rounded-full" />
          <Skeleton className="mx-auto mt-3 h-3.5 w-2/3" />
        </div>
      ))}
    </div>
  )
}

export default function ArtistsPage() {
  const { playSong, listeningHistory, likedSongs, currentSong } = usePlayer()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const [artists, setArtists] = useState(null)
  const [yours, setYours] = useState([])
  const [found, setFound] = useState({ query: '', list: [] })
  const [more, setMore] = useState('idle') // idle | loading | done

  useEffect(() => {
    let live = true
    lookUp(entriesOf(GROUPS)).then((list) => { if (live) setArtists(unique(list)) })
    return () => { live = false }
  }, [])

  // Artists from what you are playing, have played and have liked.
  const names = useMemo(() => {
    const songs = [currentSong, ...(listeningHistory || []), ...(Array.isArray(likedSongs) ? likedSongs : [])]
    const all = songs.flatMap((s) => String(s?.primaryArtists || '').split(',')).map((n) => n.trim()).filter(Boolean)
    return [...new Set(all)].slice(0, 6).join('|')
  }, [currentSong, listeningHistory, likedSongs])

  useEffect(() => {
    if (!names) return undefined
    let live = true
    lookUp(names.split('|').map((n) => [n])).then((list) => { if (live) setYours(unique(list)) })
    return () => { live = false }
  }, [names])

  const term = query.trim()
  useEffect(() => {
    if (!term) return undefined
    let live = true
    const timer = setTimeout(async () => {
      let list = []
      try {
        list = (await searchArtists(term, 0, 30))?.data?.results || []
      } catch { /* shown as no results */ }
      if (live) setFound({ query: term, list: unique(list) })
    }, 350)
    return () => { live = false; clearTimeout(timer) }
  }, [term])

  const loadMore = async () => {
    setMore('loading')
    const extra = await lookUp(entriesOf(MORE_GROUPS))
    setArtists((prev) => unique([...(prev || []), ...extra]))
    setMore('done')
  }

  const play = async (artist) => {
    const res = await getArtistSongs(artist.id, 0, 'popularity', 'desc')
    const songs = res?.data?.results || res?.data?.songs || []
    if (songs.length) playSong(songs[0], songs)
  }

  const searching = !!term
  const pending = searching ? found.query !== term : artists === null
  const shown = searching ? found.list : (artists || []).filter((a) => filter === 'All' || a.group === filter)

  return (
    <div className="sf-artists-page">
      <header className="sf-page-head sf-page-header mb-5 phone:!gap-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="sf-eyebrow">Discover</p>
          <h1 className="sf-page-title mt-1.5">Artists</h1>
        </div>
        <div className="sf-inline-search relative w-full sm:max-w-sm">
          <Search size={15} aria-hidden="true" className="sf-inline-search-icon pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sf-fg-subtle" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find an artist"
            aria-label="Find an artist"
            className={cn(
              'sf-inline-search-input h-10 touch:h-11 w-full rounded-full bg-transparent pl-9 pr-8 text-sm text-sf-fg placeholder:text-sf-fg-muted',
              '[&::-webkit-search-cancel-button]:hidden',
              FOCUS_RING,
            )}
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear artist search" className={cn('absolute right-2 top-1/2 grid size-6 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-sf-fg-subtle hover:bg-sf-surface-3 hover:text-sf-fg', FOCUS_RING)}>
              <X size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {!searching && (
        <div className="sf-no-scrollbar -mx-4 mb-8 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:px-0 phone:mb-5" role="group" aria-label="Filter artists">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={cn('sf-chip shrink-0', FOCUS_RING)}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      {!searching && filter === 'All' && yours.length > 0 && (
        <section aria-labelledby="your-artists" className="sf-shelf mb-10">
          <h2 id="your-artists" className="sf-section-title mb-4">From your listening</h2>
          <ArtistGrid artists={yours} onPlay={play} />
        </section>
      )}

      <section aria-label={searching ? 'Search results' : 'Popular artists'} className="sf-shelf" aria-busy={pending}>
        {!searching && filter === 'All' && <h2 className="sf-section-title mb-4">Popular</h2>}
        {pending ? (
          <GridSkeleton />
        ) : shown.length ? (
          <ArtistGrid artists={shown} onPlay={play} />
        ) : (
          <EmptyState icon={searching ? SearchX : CloudOff} title={searching ? `No artists match “${term}”` : "Couldn't load artists"}>
            {searching ? 'Check the spelling, or try another name.' : 'Check your connection and reload the page.'}
          </EmptyState>
        )}
      </section>

      {!searching && artists !== null && more !== 'done' && (
        <div className="mt-10 flex justify-center">
          <Button variant="secondary" size="sm" onClick={loadMore} disabled={more === 'loading'}>
            {more === 'loading' ? 'Loading…' : 'Show more artists'}
          </Button>
        </div>
      )}
    </div>
  )
}
