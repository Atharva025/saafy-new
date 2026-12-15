import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { Play, Pause, Shuffle, PartyPopper, CloudMoon, Heart, Dumbbell, Flame } from 'lucide-react'
import { Button, Shelf, MediaCard, Cover, Skeleton, cn, FOCUS_RING } from '@/ui'
import { usePlayer } from '@/context/PlayerContext'
import { getThemedContent, getForYouMix } from '@/lib/discovery'
import { searchPlaylists } from '@/lib/api'
import { PublicPlaylistCard } from '../publicPlaylist'
import { isImitation } from '@/lib/isImitation'
import { toTrack } from '../track'
import { playlistCover } from '../playlistArt'

const greeting = () => {
  const h = new Date().getHours()
  return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

const MOODS = [
  { id: 'trending', label: 'Trending', icon: Flame },
  { id: 'party', label: 'Party', icon: PartyPopper },
  { id: 'chill', label: 'Chill', icon: CloudMoon },
  { id: 'romantic', label: 'Romance', icon: Heart },
  { id: 'workout', label: 'Workout', icon: Dumbbell },
]

const SHELVES = [
  { id: 'trending', title: 'Trending now', subtitle: 'What everyone is playing' },
  { id: 'chill', title: 'Chill vibes', subtitle: 'Slow down for a bit' },
  { id: 'party', title: 'Party hits', subtitle: 'Turn it up' },
  { id: 'romantic', title: 'Love songs' },
  { id: 'workout', title: 'Workout energy' },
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

function FeaturedTrack({ song, list, currentSongId, isPlaying, onPlay, onPlayItem, onShuffle }) {
  const t = toTrack(song)
  const upNextTrending = list.slice(1, 5)
  const isHeroActive = currentSongId === song.id

  return (
    <section
      aria-label="Featured"
      className="sf-featured relative mb-7 overflow-hidden rounded-sf-xl bg-sf-surface-2 p-4 sm:p-6"
    >
      {t.image && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0 scale-125 bg-cover bg-center opacity-25 blur-3xl saturate-150"
            style={{ backgroundImage: `url("${t.image}")` }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-sf-surface-1/92 via-sf-surface-1/80 to-sf-surface-1/90" />
        </div>
      )}

      <div className="relative z-[1] grid items-center gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)]">
        <div className="flex items-center gap-4 sm:gap-5">
          <Cover src={t.image} alt="" framed className="size-24 shrink-0 !rounded-sf-lg sm:size-40 md:size-48" />
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sf-accent/25 bg-sf-accent-soft px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sf-accent">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-sf-accent" />
              <span>Trending · #1</span>
            </div>
            <h2 className="mt-2.5 line-clamp-2 text-xl font-bold leading-tight tracking-tight text-sf-fg sm:text-2xl md:text-3xl">
              {t.title}
            </h2>
            <p className="mt-1 line-clamp-1 text-xs text-sf-fg-muted sm:text-sm">
              {t.artist}
              {t.album && t.album.toLowerCase() !== t.title.toLowerCase() ? ` · ${t.album}` : ''}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="primary" size="sm" icon={isHeroActive && isPlaying ? Pause : Play} onClick={onPlay} className="px-4 sm:h-9 sm:px-5">
                {isHeroActive && isPlaying ? 'Pause' : 'Play'}
              </Button>
              <Button variant="secondary" size="sm" icon={Shuffle} onClick={onShuffle} aria-label={`Shuffle ${list.length} songs`} className="px-3.5 sm:h-9 sm:px-4">
                <span className="hidden sm:inline">Shuffle</span>
              </Button>
            </div>
          </div>
        </div>

        {upNextTrending.length > 0 && (
          <div className="hidden border-l border-sf-border/80 pl-6 xl:block">
            <p className="mb-2 sf-eyebrow">
              Also trending
            </p>
            <div className="space-y-1">
              {upNextTrending.map((item, idx) => {
                const tr = toTrack(item)
                const active = currentSongId === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onPlayItem(item)}
                    className={cn(
                      'group flex w-full items-center gap-3 rounded-sf-md px-2 py-1.5 text-left cursor-pointer sf-transition hover:bg-sf-surface-3/60',
                      active && 'bg-sf-surface-3/70',
                      FOCUS_RING,
                    )}
                  >
                    <span className="w-4 text-center text-xs font-semibold tabular-nums text-sf-fg-subtle">
                      {idx + 2}
                    </span>
                    <Cover src={tr.image} className="size-11 shrink-0 !rounded-sf-sm" />
                    <span className="min-w-0 flex-1">
                      <span className={cn('block truncate text-[13px] font-semibold', active ? 'text-sf-accent' : 'text-sf-fg')}>
                        {tr.title}
                      </span>
                      <span className="block truncate text-xs text-sf-fg-muted">{tr.artist}</span>
                    </span>
                    {active ? (
                      <MiniEq playing={isPlaying} />
                    ) : (
                      <Play size={13} fill="currentColor" aria-hidden="true" className="shrink-0 text-sf-fg-muted opacity-0 sf-transition group-hover:opacity-100" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}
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
        'group flex h-16 items-center gap-3 overflow-hidden rounded-sf-md border pr-3 text-left cursor-pointer sf-transition',
        active
          ? 'border-sf-accent/30 bg-sf-surface-2 shadow-sf-1'
          : 'border-sf-border/80 bg-sf-surface-2/80 hover:border-sf-border-strong hover:bg-sf-surface-3/85 hover:shadow-sf-1',
        FOCUS_RING,
      )}
    >
      <Cover src={t.image} className="size-16 shrink-0 !rounded-none" />
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate text-[13px] font-semibold', active ? 'text-sf-accent' : 'text-sf-fg')}>
          {t.title}
        </span>
        <span className="block truncate text-xs text-sf-fg-muted">{t.artist}</span>
      </span>
      {active && playing ? (
        <span className="shrink-0 pr-1">
          <MiniEq playing />
        </span>
      ) : (
        <span
          className={cn(
            'grid size-7 shrink-0 place-items-center rounded-full bg-sf-primary text-sf-on-primary shadow-sf-2 sf-transition',
            active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
          )}
        >
          <Play size={12} fill="currentColor" className="translate-x-[0.5px]" aria-hidden="true" />
        </span>
      )}
    </button>
  )
}

export default function HomePage() {
  const navigate = useNavigate()
  const { user } = useOutletContext()
  const { listeningHistory = [], playlists = [], recommendations = [], currentSong, isPlaying, playSong, togglePlay } = usePlayer()
  const [feeds, setFeeds] = useState({})
  const [mix, setMix] = useState(null)
  const [publicLists, setPublicLists] = useState([])

  useEffect(() => {
    let alive = true
    getForYouMix(12).then((r) => alive && setMix(r?.songs || [])).catch(() => alive && setMix([]))
    // a few from each language, so the row isn't all one kind
    Promise.allSettled(['bollywood', 'marathi', 'punjabi', 'english'].map((q) => searchPlaylists(q, 0, 4))).then((results) => {
      if (!alive) return
      const lists = results.flatMap((r) => (r.status === 'fulfilled' ? r.value?.data?.results || [] : []))
      setPublicLists([...new Map(lists.filter((p) => !isImitation(p)).map((p) => [p.id, p])).values()])
    })
    SHELVES.forEach(({ id }) => {
      getThemedContent(id, 12)
        .then((r) => alive && setFeeds((f) => ({ ...f, [id]: r?.songs || [] })))
        .catch(() => alive && setFeeds((f) => ({ ...f, [id]: [] })))
    })
    return () => { alive = false }
  }, [])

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

  const shuffle = (list) => {
    if (!list.length) return
    const s = [...list].sort(() => Math.random() - 0.5)
    playSong(s[0], s)
  }

  const playMood = (id) => {
    const list = feeds[id]
    if (list?.length) shuffle(list)
    else navigate(`/search?q=${encodeURIComponent(id + ' songs')}`)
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
    <div className="flex gap-2 py-3" aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="w-[164px] shrink-0 p-2.5 sm:w-[172px]">
          <Skeleton className="aspect-square w-full !rounded-sf-md" />
          <Skeleton className="mt-2.5 h-3.5 w-3/4" />
          <Skeleton className="mt-1.5 h-3 w-1/2" />
        </div>
      ))}
    </div>
  )

  return (
    <div>
      <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="sf-eyebrow">
            {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          <h1 className="sf-gradient-headline sf-page-title mt-1">
            {greeting()}{user ? `, ${user.displayName || user.username}` : ''}
          </h1>
        </div>

        {/* Mood quick-launchers */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 sf-no-scrollbar" role="group" aria-label="Play a mood">
          {MOODS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => playMood(id)}
              className={cn(
                'sf-chip shrink-0',
                FOCUS_RING,
              )}
            >
              <Icon size={14} aria-hidden="true" className="text-sf-fg-muted" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </header>

      {featured ? (
        <FeaturedTrack
          song={featured}
          list={trending}
          currentSongId={currentSong?.id}
          isPlaying={isPlaying}
          onPlay={() => handleTrackPlay(featured, trending)}
          onPlayItem={(item) => handleTrackPlay(item, trending)}
          onShuffle={() => shuffle(trending)}
        />
      ) : (
        <Skeleton className="mb-7 h-48 w-full !rounded-sf-xl" />
      )}

      {/* Quick picks */}
      {quick.length > 0 && (
        <section aria-label={hasRecent ? 'Jump back in' : 'Quick picks'} className="mb-6">
          <h2 className="sf-section-title mb-3 px-1">
            {hasRecent ? 'Jump back in' : 'Quick picks'}
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {quick.map((s) => (
              <QuickPick
                key={s.id}
                song={s}
                active={currentSong?.id === s.id}
                playing={isPlaying}
                onPlay={() => handleTrackPlay(s, quick)}
              />
            ))}
          </div>
        </section>
      )}

      {mix === null ? shelfSkeleton : forYou.length > 0 && (
        <Shelf title="Made for you" subtitle="A fresh mix across languages">{songShelf(forYou)}</Shelf>
      )}

      {myPlaylists.length > 0 && (
        <Shelf title="Your playlists">
          {myPlaylists.map((p) => (
            <MediaCard
              key={p._id}
              image={playlistCover(p)}
              title={p.name}
              subtitle={`Playlist · ${p.songs?.length || 0} songs`}
              onClick={() => navigate(`/playlist/${p._id}`)}
            />
          ))}
        </Shelf>
      )}

      {publicLists.length > 0 && (
        <Shelf title="Playlists to try">
          {publicLists.map((p) => <PublicPlaylistCard key={p.id} playlist={p} />)}
        </Shelf>
      )}

      {recommendations.length > 0 && (
        <Shelf title="Because you listened" subtitle="Recommended from your recent plays">
          {songShelf(recommendations.filter((s) => !isImitation(s)).slice(0, 12))}
        </Shelf>
      )}

      {SHELVES.map(({ id, title, subtitle }) => {
        const list = id === 'trending' ? trending.slice(5) : feeds[id]
        if (list === undefined) return <div key={id}>{shelfSkeleton}</div>
        if (!list.length) return null
        return <Shelf key={id} title={title} subtitle={subtitle}>{songShelf(list)}</Shelf>
      })}
    </div>
  )
}
