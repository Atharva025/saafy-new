import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Play, BarChart3, Clock, ArrowUpRight, ArrowDownRight } from 'lucide-react'
import { Button, Tabs, Cover, Skeleton, EmptyState, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { ErrorState } from '../ErrorState'
import { getListeningAnalytics, getSong, searchArtists } from '@/lib/api'
import { CARD, EYEBROW, DayRing, Panel, TrendChart, WeekClock, WeekdayBars } from '../stats/charts'
import { buckets, DAYS, duration, hourLabel, nf, plays } from '../stats/format'

const RANGES = [
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: 'all', label: 'All time' },
]
const SLOTS = [
  ['morning', 'Morning', '6am – 12pm'],
  ['afternoon', 'Afternoon', '12 – 5pm'],
  ['evening', 'Evening', '5 – 9pm'],
  ['night', 'Night', '9pm – 6am'],
]
const share = (n, total) => Math.round((n / (total || 1)) * 100)

/** The API may return comma-joined artist names; count each artist individually. */
function individualArtists(list) {
  const map = new Map()
  ;(list || []).forEach((e) => {
    String(e.artistName || '').split(',').map((n) => n.trim()).filter(Boolean).forEach((name) => {
      const key = name.toLowerCase()
      if (key === 'unknown artist') return
      const cur = map.get(key) || { name, plays: 0 }
      cur.plays += e.playCount || 1
      map.set(key, cur)
    })
  })
  return [...map.values()].sort((a, b) => b.plays - a.plays).slice(0, 6)
}

function Delta({ now, before, period }) {
  if (before == null) return null
  if (!before) return <span className="text-xs text-sf-fg-subtle">new</span>
  const change = Math.round(((now - before) / before) * 100)
  const Icon = change < 0 ? ArrowDownRight : ArrowUpRight
  return (
    <span title={`Compared with the ${period} before`} className={cn('inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums', change > 0 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-sf-fg/5 text-sf-fg-muted')}>
      {change !== 0 && <Icon size={12} aria-hidden="true" />}
      {change > 0 ? '+' : ''}{change}%<span className="sr-only"> compared with the {period} before</span>
    </span>
  )
}

function Metric({ label, value, unit, sub, delta }) {
  return (
    <div className="bg-sf-surface-1 px-4 py-3.5">
      <dt className={EYEBROW}>{label}</dt>
      <dd className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-2xl font-semibold leading-none tracking-tight tabular-nums text-sf-fg">{value}{unit && <span className="ml-1 text-base font-medium text-sf-fg-muted">{unit}</span>}</span>
        {delta}
      </dd>
      <dd className="mt-1.5 text-xs text-sf-fg-subtle">{sub}</dd>
    </div>
  )
}

/** One of the three "your number one" tiles. */
function Highlight({ label, art, title, sub, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag {...(onClick ? { type: 'button', onClick, 'aria-label': `Play ${title}` } : {})} className={cn(CARD, 'flex items-center gap-4 p-4 text-left', onClick && cn('group cursor-pointer sf-transition hover:border-sf-accent/50', FOCUS_RING))}>
      {art}
      <span className="min-w-0 flex-1">
        <span className={cn(EYEBROW, 'block')}>{label}</span>
        <span className="mt-1 block truncate text-base font-semibold tracking-tight text-sf-fg">{title}</span>
        <span className="block truncate text-sm text-sf-fg-muted">{sub}</span>
      </span>
      {onClick && <Play size={16} fill="currentColor" aria-hidden="true" className="shrink-0 text-sf-fg-subtle group-hover:text-sf-accent" />}
    </Tag>
  )
}

function Report({ stats, range }) {
  const { playSong } = usePlayer()
  const toast = useToast()
  const [images, setImages] = useState({})
  const artists = useMemo(() => individualArtists(stats.topArtists), [stats])

  useEffect(() => {
    let cancelled = false
    Promise.all(artists.map(async (a) => {
      try {
        const hit = (await searchArtists(a.name, 0, 1))?.data?.results?.[0]
        return [a.name, hit?.image?.[2]?.url || hit?.image?.[1]?.url || '']
      } catch { return [a.name, ''] }
    })).then((pairs) => !cancelled && setImages(Object.fromEntries(pairs)))
    return () => { cancelled = true }
  }, [artists])

  const playTop = async (s) => {
    try {
      const res = await getSong(s.songId)
      if (res?.success && res.data) playSong(res.data)
      else toast.error('Could not load that song')
    } catch { toast.error('Could not load that song') }
  }

  const total = stats.totalPlays
  const trend = stats.trend || []
  // an older server sends no minutes per day: better no line than a flat, wrong one
  const series = trend.length > 1 && trend[0].minutes != null ? buckets(trend) : null
  const activeDays = trend.filter((t) => t.count > 0).length
  const period = range === '7d' ? '7 days' : '30 days'
  const songs = stats.topSongs || []
  const maxArtist = Math.max(1, ...artists.map((a) => a.plays))
  const slots = stats.timeOfDay || {}
  const [peakKey, peakName] = [...SLOTS].sort((a, b) => (slots[b[0]] || 0) - (slots[a[0]] || 0))[0]
  // figures below arrive only from servers that send them
  const { heatmap, streak, newSongs, uniqueSongs, uniqueArtists, previous } = stats
  const dayTotals = heatmap?.map((row) => row.reduce((n, v) => n + v, 0))
  const hourTotals = heatmap?.[0].map((_, h) => heatmap.reduce((n, row) => n + row[h], 0))
  const topDay = dayTotals && DAYS[dayTotals.indexOf(Math.max(...dayTotals))]
  const topHour = hourTotals?.indexOf(Math.max(...hourTotals))
  const replays = total - (newSongs || 0)

  const [hours, mins] = [Math.floor(stats.totalMinutes / 60), Math.round(stats.totalMinutes % 60)]

  return (
    <div className="space-y-4">
      <section aria-label="Overview" className={cn(CARD, 'overflow-hidden xl:grid xl:grid-cols-[25rem_minmax(0,1fr)]')}>
        <dl className="grid grid-cols-2 gap-px border-b border-sf-border/70 bg-sf-border/70 xl:border-b-0 xl:border-r">
          <Metric label="Time listened" value={hours ? `${nf.format(hours)}h ${mins}m` : `${mins}m`} delta={<Delta now={stats.totalMinutes} before={previous?.minutes} period={period} />} sub={`${duration(stats.totalMinutes / (activeDays || 1))} on a day you listen`} />
          <Metric label="Songs played" value={nf.format(total)} delta={<Delta now={total} before={previous?.plays} period={period} />} sub={uniqueSongs != null ? `${nf.format(uniqueSongs)} different songs` : 'In this period'} />
          <Metric label="Active days" value={activeDays} unit={`/ ${trend.length}`} sub={`${share(activeDays, trend.length)}% of the days`} />
          {streak
            ? <Metric label="Streak" value={streak.current} unit={streak.current === 1 ? 'day' : 'days'} sub={`Longest so far: ${streak.longest}`} />
            : <Metric label="Artists" value={nf.format(uniqueArtists ?? artists.length)} sub="Heard in this period" />}
        </dl>
        <div className="h-48 p-4 xl:h-auto">
          {series ? <TrendChart key={range} {...series} /> : <p className="grid h-full place-content-center text-center text-sm text-sf-fg-muted">The day-by-day chart needs at least two days of listening data.</p>}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        {artists[0] && <Highlight label="Top artist" art={<Cover round src={images[artists[0].name]} sizes="64px" alt="" className="size-16 shrink-0" />} title={artists[0].name} sub={`${share(artists[0].plays, total)}% of your plays`} />}
        {songs[0] && <Highlight label="Top song" art={<Cover src={songs[0].image} sizes="64px" alt="" className="size-16 shrink-0" />} title={songs[0].songName} sub={plays(songs[0].playCount)} onClick={() => playTop(songs[0])} />}
        <Highlight
          label="Peak time"
          art={<span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-full bg-sf-accent/10 text-sf-accent"><Clock size={24} /></span>}
          title={topDay ? `${topDay}s, ${hourLabel(topHour)}` : peakName}
          sub={topDay ? 'When you listen most' : plays(slots[peakKey] || 0)}
        />
      </div>

      <div className={cn('grid gap-4', heatmap && 'xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]')}>
        {heatmap && (
          <Panel title="Your listening week" note="Hour by hour, India time">
            <WeekClock heatmap={heatmap} />
          </Panel>
        )}
        <Panel title="Time of day" note="Share of plays">
          <DayRing total={total} slots={SLOTS.map(([key, name, time]) => ({ name, time, value: slots[key] || 0 }))} />
        </Panel>
      </div>

      {(heatmap || newSongs != null) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {heatmap && (
            <Panel title="Day by day" note="Plays on each weekday">
              <WeekdayBars heatmap={heatmap} />
            </Panel>
          )}
          {newSongs != null && (
            <Panel title="New or familiar" note={range === 'all' ? 'First listens and replays' : 'Never played before this period'}>
              <div className="grid grid-cols-2 gap-4">
                {[['New to you', newSongs, 'bg-sf-accent'], ['Replays', replays, 'bg-sf-fg/20']].map(([label, n, dot]) => (
                  <div key={label}>
                    <p className="flex items-center gap-2 text-xs text-sf-fg-muted"><span aria-hidden="true" className={cn('size-2 rounded-full', dot)} />{label}</p>
                    <p className="mt-1.5 text-4xl font-semibold tracking-tight tabular-nums text-sf-fg">{share(n, total)}%</p>
                    <p className="text-xs tabular-nums text-sf-fg-subtle">{plays(n)}</p>
                  </div>
                ))}
              </div>
              <div aria-hidden="true" className="mt-6 flex h-2 gap-0.5 overflow-hidden rounded-full">
                <div className="bg-sf-accent" style={{ width: `${share(newSongs, total)}%` }} />
                <div className="flex-1 bg-sf-fg/10" />
              </div>
            </Panel>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Top artists" note="By plays">
          {artists.length === 0 ? <p className="text-sm text-sf-fg-muted">No artist details for these plays.</p> : (
            <ol className="-my-2">
              {artists.map((a, i) => (
                <li key={a.name} className="flex items-center gap-3 border-t border-sf-border/60 py-2.5 first:border-t-0">
                  <span className="w-5 text-xs tabular-nums text-sf-fg-subtle">{String(i + 1).padStart(2, '0')}</span>
                  <Cover round src={images[a.name]} sizes="36px" alt="" className="size-9 shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-sf-fg">{a.name}</span>
                  <span aria-hidden="true" className="h-1 w-20 rounded-full bg-sf-fg/10 sm:w-32"><span className="block h-full rounded-full bg-sf-accent" style={{ width: `${(a.plays / maxArtist) * 100}%` }} /></span>
                  <span className="w-14 text-right text-xs tabular-nums text-sf-fg-muted">{plays(a.plays)}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="On repeat" note="Press to play">
          <ol className="-mx-2 -my-2">
            {songs.slice(0, 6).map((s, i) => (
              <li key={s.songId} className="border-t border-sf-border/60 first:border-t-0">
                <button type="button" onClick={() => playTop(s)} aria-label={`Play ${s.songName}`} className={cn('group flex w-full cursor-pointer items-center gap-3 rounded-sf-md px-2 py-2 text-left sf-transition hover:bg-sf-surface-2', FOCUS_RING)}>
                  <span className="w-5 text-xs tabular-nums text-sf-fg-subtle">{String(i + 1).padStart(2, '0')}</span>
                  <Cover src={s.image} sizes="36px" alt="" className="size-9 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-sf-fg group-hover:text-sf-accent">{s.songName}</span>
                    <span className="block truncate text-xs text-sf-fg-muted">{s.artistName}</span>
                  </span>
                  <span className="w-14 text-right text-xs tabular-nums text-sf-fg-muted">{plays(s.playCount)}</span>
                </button>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </div>
  )
}

export default function StatsPage() {
  const { user, openAuth } = useOutletContext()
  const [range, setRange] = useState('7d')
  const [state, setState] = useState({ loading: !!user, error: null, stats: null, range: '7d' })
  const [attempt, setAttempt] = useState(0)
  const userId = user ? user.id || user._id : null

  useEffect(() => {
    if (!userId) return undefined
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: null }))
    getListeningAnalytics(userId, range)
      .then((res) => {
        if (cancelled) return
        if (res?.success && res.stats) setState({ loading: false, error: null, stats: res.stats, range })
        else setState({ loading: false, error: res?.error || 'Could not load your stats', stats: null, range })
      })
      .catch(() => !cancelled && setState({ loading: false, error: 'Could not reach the server', stats: null, range }))
    return () => { cancelled = true }
  }, [userId, range, attempt])

  const { loading, error, stats } = state

  return (
    <div>
      <header className="sf-page-head sf-page-header mb-6 phone:mb-4 phone:!gap-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="sf-eyebrow">Listening insights</p>
          <h1 className="sf-page-title mt-1.5">Your stats</h1>
        </div>
        {user && <Tabs tabs={RANGES} value={range} onChange={setRange} label="Time range" />}
      </header>

      {!user && (
        <EmptyState icon={BarChart3} title="Sign in to see your stats" action={<Button variant="primary" onClick={openAuth}>Sign in</Button>}>
          Listening time, top artists and songs are tracked on your account.
        </EmptyState>
      )}

      {/* the last report stays on screen, dimmed, while another range loads */}
      {user && loading && !stats && (
        <div className="space-y-4" aria-busy="true" aria-label="Loading stats">
          <Skeleton className="h-96" />
          <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>
        </div>
      )}

      {user && error && !loading && <ErrorState title="Couldn't load your stats" message={error} onRetry={() => setAttempt((a) => a + 1)} />}

      {user && stats && (
        <div aria-busy={loading} className={cn('transition-opacity duration-200', loading && 'opacity-50')}>
          {stats.totalPlays === 0
            ? <EmptyState icon={BarChart3} title={state.range === 'all' ? 'Nothing played yet' : `Nothing played in the last ${state.range === '7d' ? '7' : '30'} days`}>Play something and it will show up here.</EmptyState>
            : <Report stats={stats} range={state.range} />}
        </div>
      )}
    </div>
  )
}
