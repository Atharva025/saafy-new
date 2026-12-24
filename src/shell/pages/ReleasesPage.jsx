import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Disc3 } from 'lucide-react'
import { Button, Cover, EmptyState, Skeleton, Surface, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { topArtists } from '../assistant/forYou'
import { lookUp, photoOf, unique } from '../artistLookup'
import { ErrorState } from '../ErrorState'
import { FollowButton } from '../FollowButton'
import { useFollowing } from '../following'
import { byAge, useNewReleases } from '../newReleases'
import { ReleaseCard } from '../ReleaseCard'
import { readTaste, TASTE_ARTISTS } from '../taste'
import { toTrack } from '../track'

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-1 gap-y-3 -mx-2.5 phone:grid-cols-2'
const SUGGESTED = 8

/** Artists worth following: the ones you play and picked first, then popular ones. */
function Suggestions({ following }) {
  const { listeningHistory = [], likedSongs = [] } = usePlayer()
  const [artists, setArtists] = useState(null)

  useEffect(() => {
    let live = true
    const names = [...topArtists(listeningHistory, likedSongs, SUGGESTED).map((a) => a.name), ...readTaste().artists, ...TASTE_ARTISTS]
    const followed = new Set(following.map((a) => a.name.toLowerCase()))
    const wanted = [...new Set(names)].filter((n) => !followed.has(n.toLowerCase())).slice(0, SUGGESTED)
    lookUp(wanted.map((n) => [n])).then((list) => live && setArtists(unique(list)))
    return () => { live = false }
    // Picked once, so a row doesn't vanish under your finger as you follow it.
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (artists?.length === 0) return null
  return (
    <section aria-label="Artists to follow" className="py-5">
      <h2 className="sf-section-title mb-3">Artists to follow</h2>
      <Surface level={1} className="sf-list-panel grid gap-x-4 p-1.5 lg:grid-cols-2">
        {artists === null
          ? Array.from({ length: SUGGESTED }, (_, i) => <Skeleton key={i} className="m-2 h-12" />)
          : artists.map((a) => {
            const name = toTrack({ name: a.name }).title
            return (
              <div key={a.id} className="flex min-h-16 items-center gap-3 px-2">
                <Link to={`/artist/${a.id}`} className={cn('flex min-w-0 flex-1 items-center gap-3 rounded-sf-md', FOCUS_RING)}>
                  <Cover src={photoOf(a)} round sizes="64px" alt="" className="size-11 shrink-0" />
                  <span className="truncate text-sm font-semibold text-sf-fg">{name}</span>
                </Link>
                <FollowButton artist={a} className="shrink-0" />
              </div>
            )
          })}
      </Surface>
    </section>
  )
}

export default function ReleasesPage() {
  const navigate = useNavigate()
  const following = useFollowing()
  const { releases, loading, failed, retry } = useNewReleases(following)

  return (
    <div>
      <header className="sf-page-head sf-page-header mb-5">
        <p className="sf-eyebrow">Discover</p>
        <h1 className="sf-page-title mt-1.5">New releases</h1>
        <p className="mt-2 text-sm text-sf-fg-muted">
          {following.length ? 'The last three months from the artists you follow.' : 'Follow the artists you like, and their new music shows up here.'}
        </p>
      </header>

      {loading && (
        <div className={GRID} aria-busy="true" aria-label="Loading new releases">
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} className="p-2.5"><Skeleton className="aspect-square w-full !rounded-sf-md" /><Skeleton className="mt-2.5 h-3.5 w-3/4" /><Skeleton className="mt-1.5 h-3 w-1/2" /></div>
          ))}
        </div>
      )}

      {!loading && failed && !releases.length && (
        <ErrorState title="Couldn't load new releases" message="Check your connection and try again." onRetry={retry} />
      )}

      {!loading && !failed && following.length > 0 && !releases.length && (
        <EmptyState icon={Disc3} title="Nothing new right now" action={<Button variant="secondary" onClick={() => navigate('/artists')}>Find more artists</Button>}>
          The artists you follow haven&apos;t released anything in the last three months.
        </EmptyState>
      )}

      {!loading && byAge(releases).map(({ title, list }) => (
        <section key={title} aria-label={title} className="py-4">
          <h2 className="sf-section-title mb-2">{title}</h2>
          <div className={GRID}>{list.map((r) => <ReleaseCard key={r.id} release={r} className="!w-full" />)}</div>
        </section>
      ))}

      <Suggestions following={following} />
    </div>
  )
}
