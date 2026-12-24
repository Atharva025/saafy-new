import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BadgeCheck, ExternalLink } from 'lucide-react'
import { Button, Surface, TrackRow, Shelf, MediaCard, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { getArtist, getArtistSongs, searchAlbums } from '@/lib/api'
import { toTrack, coverOf } from '../track'
import { MediaHero, MediaHeroSkeleton } from '../MediaHero'
import { ErrorState } from '../ErrorState'
import { usePlaySet } from '../usePlaySet'
import { FollowButton } from '../FollowButton'
import { lookUp } from '../artistLookup'
import { BASE } from '../nav'

// some biographies arrive with UTF-8 punctuation decoded as Windows-1252 ("â€™")
const MOJIBAKE = { '\u02dc': '‘', '\u2122': '’', '\u0153': '“', '\u009d': '”', '\u201c': '–', '\u201d': '—', '\u00a6': '…' }
const repair = (text) => text.replace(/\u00e2\u20ac([\u02dc\u2122\u0153\u009d\u201c\u201d\u00a6])/g, (_, c) => MOJIBAKE[c])

const plain = (v) => repair(String(v || ''))
  .replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").trim()

/** The source sends the biography either as one string or as titled sections. */
const bioSections = (bio) => (Array.isArray(bio) ? [...bio].sort((a, b) => a.sequence - b.sequence) : [{ text: bio }])
  .map((b) => ({ title: plain(b?.title), text: plain(b?.text) }))
  .filter((b) => b.text)

/** "25-04-1987" → "25 April 1987"; anything unexpected is left out. */
const birthDate = (dob) => {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dob || '')
  return m ? new Date(+m[3], +m[2] - 1, +m[1]).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : ''
}

const titleCase = (w) => w.charAt(0).toUpperCase() + w.slice(1)

function About({ artist, sections }) {
  const [open, setOpen] = useState(false)
  const languages = (artist.availableLanguages || []).filter((l) => l !== 'unknown' && l !== 'instrumental').map(titleCase)
  const facts = [
    ['Born', birthDate(artist.dob)],
    ['Followers', artist.followerCount ? Number(artist.followerCount).toLocaleString('en-IN') : ''],
    ['Sings in', languages.join(', ')],
  ].filter(([, v]) => v)
  const wiki = /^https?:\/\//.test(artist.wiki || '') ? artist.wiki.replace(/^http:/, 'https:') : ''
  const long = sections.length > 1 || (sections[0]?.text.length || 0) > 500

  if (!sections.length && !facts.length) return null

  return (
    <section aria-label="About" className="py-5">
      <h2 className="sf-section-title mb-3">About</h2>
      <Surface level={1} className="grid grid-cols-1 gap-8 p-5 md:p-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="min-w-0">
          {(open ? sections : sections.slice(0, 1)).map((b, i) => (
            <div key={i} className="mb-4 last:mb-0">
              {open && b.title && <h3 className="mb-1 text-sm font-bold text-sf-fg">{b.title}</h3>}
              <p className={cn('max-w-2xl whitespace-pre-line text-sm leading-relaxed text-sf-fg-muted', !open && 'line-clamp-6')}>{b.text}</p>
            </div>
          ))}
          {long && <Button variant="ghost" size="sm" className="mt-3" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{open ? 'Show less' : 'Read more'}</Button>}
        </div>
        <dl className="space-y-4">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs font-semibold text-sf-fg-subtle">{label}</dt>
              <dd className="mt-0.5 text-sm font-medium text-sf-fg">{value}</dd>
            </div>
          ))}
          {wiki && (
            <a href={wiki} target="_blank" rel="noreferrer noopener" className={cn('inline-flex items-center gap-1.5 text-sm font-semibold text-sf-accent hover:underline', FOCUS_RING)}>
              Wikipedia <ExternalLink size={14} aria-hidden="true" />
            </a>
          )}
        </dl>
      </Surface>
    </section>
  )
}

/** The source can't read some artists' details (Diljit Dosanjh's biography breaks it), but their songs still name them. */
async function artistFromSongs(id, songs) {
  const credit = songs.flatMap((s) => s.artists || []).find((a) => String(a.id) === id)
  if (!credit) return null
  const [found] = await lookUp([[plain(credit.name)]])
  return String(found?.id) === id ? found : credit
}

const compact = (n) => new Intl.NumberFormat('en', { notation: 'compact' }).format(n)

export default function ArtistPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { currentSong, isPlaying, togglePlay, playSong } = usePlayer()
  const [state, setState] = useState({ loading: true, error: null, artist: null, songs: [], albums: [] })
  const [visible, setVisible] = useState(5)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setState({ loading: true, error: null, artist: null, songs: [], albums: [] })
    setVisible(5)
    ;(async () => {
      try {
        const [artistRes, songsRes] = await Promise.all([getArtist(id).catch(() => null), getArtistSongs(id, 0, 'popularity', 'desc')])
        const songs = songsRes?.data?.songs || songsRes?.data?.results || []
        const artist = (artistRes?.success && artistRes.data) || await artistFromSongs(id, songs)
        if (cancelled) return
        if (!artist) return setState((s) => ({ ...s, loading: false, error: 'Check your connection and try again.' }))
        setState({ loading: false, error: null, artist, songs, albums: artist.topAlbums || [] })
        if (!artist.topAlbums?.length && artist.name) {
          const alb = await searchAlbums(artist.name, 0, 12)
          if (!cancelled) setState((s) => ({ ...s, albums: alb?.data?.results || [] }))
        }
      } catch {
        if (!cancelled) setState((s) => ({ ...s, loading: false, error: 'Check your connection and try again.' }))
      }
    })()
    return () => { cancelled = true }
  }, [id, attempt])

  const { loading, error, artist, songs, albums } = state
  const { playAll, shuffleAll } = usePlaySet(songs)
  const bio = useMemo(() => bioSections(artist?.bio), [artist])
  // newest first, without releases already listed under Albums
  const singles = useMemo(() => {
    const seen = new Set(albums.map((a) => a.id))
    return (artist?.singles || []).filter((a) => a?.id && !seen.has(a.id) && seen.add(a.id)).sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0))
  }, [artist, albums])

  if (loading) return <MediaHeroSkeleton round />
  if (error) return <ErrorState title="Couldn't load this artist" message={error} onRetry={() => setAttempt((a) => a + 1)} />

  const followers = artist.followerCount ? `${compact(Number(artist.followerCount))} followers` : null

  return (
    <div>
      <MediaHero
        round
        eyebrow={artist.isVerified
          ? <span className="inline-flex items-center gap-1.5"><BadgeCheck size={16} aria-hidden="true" className="text-sf-accent" />Verified artist</span>
          : 'Artist'}
        title={artist.name}
        image={coverOf(artist)}
        meta={[followers, artist.dominantLanguage && titleCase(artist.dominantLanguage)].filter(Boolean).join(' · ')}
        onPlay={playAll}
        onShuffle={shuffleAll}
        disabled={!songs.length}
      >
        <FollowButton artist={artist} size="lg" className="phone:w-full" />
      </MediaHero>

      <section aria-label="Popular songs" className="py-5">
        <h2 className="sf-section-title mb-3">Popular</h2>
        {songs.length === 0 ? (
          <p className="text-sm text-sf-fg-muted">No songs available for this artist.</p>
        ) : (
          <Surface level={1} className="sf-list-panel p-1.5">
            {songs.slice(0, visible).map((s, i) => (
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
        )}
        {songs.length > visible && (
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => setVisible((v) => v + 10)}>Show more</Button>
        )}
      </section>

      {albums.length > 0 && (
        <Shelf title="Albums">
          {albums.map((a) => (
            <MediaCard
              key={a.id}
              image={coverOf(a)}
              title={String(a.name || '').replace(/&quot;/g, '"').replace(/&amp;/g, '&')}
              subtitle={[a.year, 'Album'].filter(Boolean).join(' · ')}
              onClick={() => navigate(`${BASE}/album/${a.id}`)}
            />
          ))}
        </Shelf>
      )}

      {singles.length > 0 && (
        <Shelf title="Singles and EPs">
          {singles.map((a) => (
            <MediaCard
              key={a.id}
              image={coverOf(a)}
              title={plain(a.name)}
              subtitle={[a.year, 'Single'].filter(Boolean).join(' · ')}
              onClick={() => navigate(`${BASE}/album/${a.id}`)}
            />
          ))}
        </Shelf>
      )}

      <About key={id} artist={artist} sections={bio} />
    </div>
  )
}
