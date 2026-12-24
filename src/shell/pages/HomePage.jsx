import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { Play, Pause, Shuffle } from 'lucide-react'
import { Button, IconButton, Shelf, Tabs, MediaCard, Cover, Skeleton, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { getThemedContent, getForYouMix } from '@/lib/discovery'
import { searchPlaylists } from '@/lib/api'
import TastePicker from '../TastePicker'
import { readTaste } from '../taste'
import { useHomeRows } from '../homeRows'
import { PublicPlaylistCard } from '../publicPlaylist'
import { isImitation } from '@/lib/isImitation'
import { ErrorState } from '../ErrorState'
import { toTrack } from '../track'
import { LAST_UPDATED } from '@/updates'
import { playlistCover } from '../playlistArt'
import { useFollowing } from '../following'
import { useNewReleases } from '../newReleases'
import { ReleaseCard } from '../ReleaseCard'

const greeting = () => {
  const h = new Date().getHours()
  return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

const MOODS = [
  { id: 'trending', label: 'Trending' },
  { id: 'chill', label: 'Chill' },
  { id: 'party', label: 'Party' },
  { id: 'romantic', label: 'Romance' },
  { id: 'workout', label: 'Workout' },
]

function MiniEq({ playing }) {
  return (
    <span aria-hidden="true" className="flex h-3 items-end gap-[2px]">
      {[0, 0.2, 0.4].map((delay) => (
        <span
          key={delay}
          className={cn(
            'h-full w-[2px] origin-bottom rounded-full bg-sf-accent',
            playing ? 'animate-[sf-eq_0.9s_ease-in-out_infinite] motion-reduce:animate-none' : 'scale-y-[0.35]',
          )}
          style={{ animationDelay: `${delay}s` }}
        />
      ))}
    </span>
  )
}

/** The number one trending song, as a slim banner. */
function Featured({ song, active, playing, onPlay, onShuffle }) {
  const t = toTrack(song)
  return (
    <section aria-label="Featured" className="sf-featured relative mb-6 overflow-hidden rounded-sf-xl bg-sf-surface-2 p-3.5 sm:p-4">
      {t.image && (
        <div aria-hidden="true" className="sf-wash pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 scale-125 bg-cover bg-center opacity-25 blur-3xl saturate-150" style={{ backgroundImage: `url("${t.image}")` }} />
          <div className="absolute inset-0 bg-sf-surface-1/55" />
        </div>
      )}
      <div className="relative z-[1] flex items-center gap-3.5 sm:gap-5">
        <Cover src={t.image} alt="" priority sizes="128px" framed className="size-20 shrink-0 !rounded-sf-lg shadow-sf-3 sm:size-28" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-sf-accent">Trending now</p>
          <h2 className="mt-0.5 line-clamp-1 break-all text-lg font-bold tracking-tight text-sf-fg sm:text-2xl">{t.title}</h2>
          <p className="truncate text-xs text-sf-fg-muted sm:text-sm">{t.artist}</p>
        </div>
        <IconButton icon={Shuffle} label="Shuffle trending songs" title="Shuffle trending songs" onClick={onShuffle} className="max-sm:hidden" />
        <button
          type="button"
          onClick={onPlay}
          aria-label={`${active && playing ? 'Pause' : 'Play'} ${t.title}`}
          className={cn('grid size-12 shrink-0 cursor-pointer place-items-center rounded-full bg-sf-primary text-sf-on-primary shadow-sf-3 sf-transition hover:scale-105 sm:size-14', FOCUS_RING)}
        >
          {active && playing ? <Pause size={20} fill="currentColor" aria-hidden="true" /> : <Play size={20} fill="currentColor" aria-hidden="true" className="translate-x-px" />}
        </button>
      </div>
    </section>
  )
}

function QuickPick({ song, active, playing, onPlay }) {
  const t = toTrack(song)
  return (
    <button
      type="button"
      onClick={onPlay}
      aria-label={`${active && playing ? 'Pause' : 'Play'} ${t.title} by ${t.artist}`}
      className={cn(
        'sf-quick-pick group flex h-14 min-w-0 items-center gap-2 overflow-hidden rounded-sf-md border pr-2 sm:h-16 sm:gap-3 sm:pr-3 text-left cursor-pointer sf-transition active:scale-[0.99]',
        active ? 'sf-quick-pick--active' : 'hover:-translate-y-px',
        FOCUS_RING,
      )}
    >
      <div className="relative size-14 shrink-0 overflow-hidden sm:size-16">
        <Cover src={t.image} sizes="64px" className="!size-full !rounded-none sf-transition group-hover:scale-[1.05]" />
      </div>
      <span className="min-w-0 flex-1">
        <span className={cn('line-clamp-2 text-xs font-semibold leading-snug sm:line-clamp-1 sm:text-[13px]', active ? 'text-sf-accent' : 'text-sf-fg')}>
          {t.title}
        </span>
        <span className="hidden truncate text-xs text-sf-fg-muted sm:block">{t.artist}</span>
      </span>
      {active && playing ? (
        <span className="shrink-0 pr-1">
          <MiniEq playing />
        </span>
      ) : (
        <span
          className={cn(
            'hidden size-8 shrink-0 place-items-center rounded-full bg-sf-primary sm:grid text-sf-on-primary shadow-sf-2 sf-transition group-hover:scale-105',
            active ? 'opacity-100' : 'translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100',
          )}
        >
          <Play size={13} fill="currentColor" className="translate-x-[0.5px]" aria-hidden="true" />
        </span>
      )}
    </button>
  )
}

export default function HomePage() {
  const navigate = useNavigate()
  const { user, openNews } = useOutletContext()
  const { listeningHistory = [], playlists = [], likedSongs = [], currentSong, isPlaying, playSong, togglePlay } = usePlayer()
  const [feeds, setFeeds] = useState({})
  const [mix, setMix] = useState(null)
  const [publicLists, setPublicLists] = useState([])
  const [attempt, setAttempt] = useState(0)
  const [taste, setTaste] = useState(readTaste)
  const [tasteOpen, setTasteOpen] = useState(false)
  const [mood, setMood] = useState('trending')
  const [language, setLanguage] = useState('')

  useEffect(() => {
    const sync = () => setTaste(readTaste())
    window.addEventListener('saafy-taste', sync)
    return () => window.removeEventListener('saafy-taste', sync)
  }, [])
  // First visit: ask once, a moment after the page settles.
  useEffect(() => {
    if (readTaste().done) return undefined
    const t = setTimeout(() => setTasteOpen(true), 1200)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    let alive = true
    setMix(null)
    setFeeds({})
    getForYouMix(12).then((r) => alive && setMix(r?.songs || [])).catch(() => alive && setMix([]))
    // a few from each language, so the row isn't all one kind
    const chosen = readTaste().languages.map((l) => (l === 'Hindi' ? 'bollywood' : l.toLowerCase()))
    Promise.allSettled((chosen.length ? chosen.slice(0, 4) : ['bollywood', 'marathi', 'punjabi', 'english']).map((q) => searchPlaylists(q, 0, 4))).then((results) => {
      if (!alive) return
      const lists = results.flatMap((r) => (r.status === 'fulfilled' ? r.value?.data?.results || [] : []))
      setPublicLists([...new Map(lists.filter((p) => !isImitation(p)).map((p) => [p.id, p])).values()])
    })
    MOODS.forEach(({ id }) => {
      getThemedContent(id, 12)
        .then((r) => alive && setFeeds((f) => ({ ...f, [id]: r?.songs || [] })))
        .catch(() => alive && setFeeds((f) => ({ ...f, [id]: [] })))
    })
    return () => { alive = false }
  }, [attempt, taste.languages.join()]) // eslint-disable-line react-hooks/exhaustive-deps

  const { releases } = useNewReleases(useFollowing())
  const rows = useHomeRows(taste, listeningHistory, likedSongs)

  const recent = useMemo(() => {
    const seen = new Set()
    return listeningHistory.filter((s) => s?.id && !seen.has(s.id) && seen.add(s.id)).slice(0, 12)
  }, [listeningHistory])
  // "Jump back in" only holds songs you played; with too few, show picks instead
  const hasRecent = recent.length >= 3
  const quick = (hasRecent ? recent : mix || []).slice(0, 6)
  const shown = new Set(quick.map((s) => s.id))
  const forYou = (mix || []).filter((s) => !shown.has(s.id))
  const myPlaylists = playlists.filter((p) => p._id && p.name && !p.isLikedSongs)
  const trending = feeds.trending || []
  const featured = trending[0]
  const moodSongs = mood === 'trending' ? feeds.trending?.slice(1) : feeds[mood]
  const fresh = rows.fresh.find((f) => f.language === language) || rows.fresh[0]

  const shuffle = (list) => {
    if (!list.length) return
    const s = [...list].sort(() => Math.random() - 0.5)
    playSong(s[0], s)
  }

  const handleTrackPlay = (song, list) => {
    if (currentSong?.id === song.id) togglePlay()
    else playSong(song, list)
  }

  const songShelf = (list) =>
    list.map((s) => {
      const t = toTrack(s)
      return (
        <MediaCard
          key={s.id}
          image={t.image}
          title={t.title}
          subtitle={t.artist}
          active={currentSong?.id === s.id}
          playing={isPlaying}
          onClick={() => playSong(s, list)}
          onPlay={() => handleTrackPlay(s, list)}
        />
      )
    })

  const shelfSkeleton = (
    <div className="py-5" aria-hidden="true">
      <Skeleton className="mb-3 h-6 w-40" />
      <div className="-mx-2.5 flex gap-1 overflow-hidden">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="w-[164px] shrink-0 p-2.5 sm:w-[172px]">
            <Skeleton className="aspect-square w-full !rounded-sf-md" />
            <Skeleton className="mt-2.5 h-3.5 w-3/4" />
            <Skeleton className="mt-1.5 h-3 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  )

  // everything came back empty: the API is unreachable, not "no music"
  const allFailed = mix && mix.length === 0 && MOODS.every(({ id }) => feeds[id] && feeds[id].length === 0)
  if (allFailed) {
    return <ErrorState title="Couldn't load your music" message="We couldn't reach the music service." onRetry={() => setAttempt((n) => n + 1)} className="mt-10" />
  }

  return (
    <div>
      <header className="sf-page-head mb-4">
        <h1 className="sf-page-title">
          {user ? (
            <>
              <span className="sf-greeting-time">{greeting()}<span className="phone:hidden">, </span></span>
              <span className="sf-greeting-name">{user.displayName || user.username}</span>
            </>
          ) : greeting()}
        </h1>
      </header>

      {featured ? (
        <Featured
          song={featured}
          active={currentSong?.id === featured.id}
          playing={isPlaying}
          onPlay={() => handleTrackPlay(featured, trending)}
          onShuffle={() => shuffle(trending)}
        />
      ) : (
        <Skeleton className="mb-6 h-28 w-full !rounded-sf-xl sm:h-36" />
      )}

      {quick.length > 0 && (
        <section aria-label={hasRecent ? 'Jump back in' : 'Quick picks'} className="mb-2">
          <h2 className="sf-section-title mb-3">{hasRecent ? 'Jump back in' : 'Quick picks'}</h2>
          <div className="grid grid-cols-2 gap-2 sm:gap-2.5 xl:grid-cols-3">
            {quick.map((s) => (
              <QuickPick key={s.id} song={s} active={currentSong?.id === s.id} playing={isPlaying} onPlay={() => handleTrackPlay(s, quick)} />
            ))}
          </div>
        </section>
      )}

      {myPlaylists.length > 0 && (
        <Shelf title="Your playlists">
          {myPlaylists.map((p) => (
            <MediaCard
              key={p._id}
              image={playlistCover(p)}
              title={p.name}
              subtitle={`${p.songs?.length || 0} songs`}
              onClick={() => navigate(`/playlist/${p._id}`)}
            />
          ))}
        </Shelf>
      )}

      {releases.length > 0 && (
        <Shelf title="New from artists you follow" action={<Button variant="ghost" size="sm" onClick={() => navigate('/releases')}>See all</Button>}>
          {releases.slice(0, 14).map((r) => <ReleaseCard key={r.id} release={r} />)}
        </Shelf>
      )}

      {mix === null ? shelfSkeleton : forYou.length > 0 && (
        <Shelf title="Made for you" action={<Button variant="ghost" size="sm" onClick={() => setTasteOpen(true)}>Tune</Button>}>
          {songShelf(forYou)}
        </Shelf>
      )}

      {rows.artists?.songs.length > 0 && (
        <Shelf title="From your artists">{songShelf(rows.artists.songs)}</Shelf>
      )}

      {rows.because?.songs.length >= 4 && (
        <Shelf title={`Because you played ${rows.because.title}`}>{songShelf(rows.because.songs)}</Shelf>
      )}

      <Shelf
        title="Browse by mood"
        action={moodSongs?.length > 0 && <Button variant="ghost" size="sm" icon={Shuffle} onClick={() => shuffle(moodSongs)}>Shuffle</Button>}
        toolbar={<Tabs tabs={MOODS} value={mood} onChange={setMood} label="Mood" />}
      >
        {moodSongs === undefined
          ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="m-2.5 size-36 shrink-0 !rounded-sf-md" />)
          : songShelf(moodSongs)}
      </Shelf>

      {fresh && (
        <Shelf
          title="New releases"
          toolbar={rows.fresh.length > 1 && (
            <Tabs tabs={rows.fresh.map((f) => ({ id: f.language, label: f.language }))} value={fresh.language} onChange={setLanguage} label="Language" />
          )}
        >
          {songShelf(fresh.songs)}
        </Shelf>
      )}

      {publicLists.length > 0 && (
        <Shelf title="Playlists to try">
          {publicLists.map((p) => <PublicPlaylistCard key={p.id} playlist={p} />)}
        </Shelf>
      )}

      <footer className="mt-6 flex flex-wrap items-center justify-center gap-x-1 text-sm text-sf-fg-muted">
        <span>Last updated {LAST_UPDATED}</span>
        <Button variant="ghost" size="sm" onClick={openNews}>What&apos;s new</Button>
      </footer>

      <TastePicker open={tasteOpen} onClose={() => setTasteOpen(false)} initial={taste} />
    </div>
  )
}
