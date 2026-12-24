import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Play, Shuffle } from 'lucide-react'
import { Button, Skeleton, Surface, TrackRow, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { formatSongs, getPlaylist } from '@/lib/api'
import { CHARTS } from '../charts'
import { ErrorState } from '../ErrorState'
import { readTaste } from '../taste'
import { toTrack } from '../track'
import { usePlaySet } from '../usePlaySet'

const find = (id) => CHARTS.find((c) => c.id === id)
/** Your first language that has a chart, otherwise all of India. */
const favourite = () => readTaste().languages.map((l) => find(l.toLowerCase())).find(Boolean) || CHARTS[0]

export default function ChartsPage() {
  const [params, setParams] = useSearchParams()
  const { currentSong, isPlaying, playSong, togglePlay } = usePlayer()
  const [start] = useState(favourite)
  const chart = find(params.get('language')) || start
  const [state, setState] = useState({ id: null, songs: [] })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    getPlaylist(chart.playlist)
      .then((r) => formatSongs(r?.data?.songs))
      .catch(() => [])
      .then((songs) => alive && setState({ id: chart.id, songs }))
    return () => { alive = false }
  }, [chart, attempt])

  const loading = state.id !== chart.id
  const songs = loading ? [] : state.songs
  const { playAll, shuffleAll } = usePlaySet(songs)

  return (
    <div>
      <header className="sf-page-head sf-page-header mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="sf-eyebrow">Discover</p>
          <h1 className="sf-page-title mt-1.5">Charts</h1>
          <p className="mt-2 text-sm text-sf-fg-muted">The most popular songs right now, by language.</p>
        </div>
        <div className="flex gap-2 phone:w-full phone:[&>.sf-btn]:flex-1">
          <Button variant="primary" icon={Play} onClick={playAll} disabled={!songs.length}>Play</Button>
          <Button variant="secondary" icon={Shuffle} onClick={shuffleAll} disabled={!songs.length}>Shuffle</Button>
        </div>
      </header>

      <div role="group" aria-label="Chart language" className="sf-no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:px-0">
        {CHARTS.map((c) => (
          <button key={c.id} type="button" aria-pressed={c.id === chart.id} onClick={() => setParams({ language: c.id }, { replace: true })} className={cn('sf-chip shrink-0', FOCUS_RING)}>
            {c.label}
          </button>
        ))}
      </div>

      {!loading && !songs.length ? (
        <ErrorState title="Couldn't load this chart" message="Check your connection and try again." onRetry={() => { setState({ id: null, songs: [] }); setAttempt((n) => n + 1) }} />
      ) : (
        <Surface level={1} className="sf-list-panel p-1.5" aria-busy={loading}>
          {loading
            ? Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="m-2 h-12" />)
            : songs.map((s, i) => (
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
    </div>
  )
}
