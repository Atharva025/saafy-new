import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Clock, Play, Flame, CalendarDays, Sunrise, Sun, Sunset, Moon, BarChart3 } from 'lucide-react'
import { Button, Surface, Tabs, Cover, Skeleton, cn } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { ErrorState } from '../ErrorState'
import { getListeningAnalytics, getSong, searchArtists } from '@/lib/api'

const RANGES = [
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: 'all', label: 'All time' },
]
const SLOTS = [
  { key: 'morning', label: 'Morning', time: '6am – 12pm', icon: Sunrise },
  { key: 'afternoon', label: 'Afternoon', time: '12pm – 5pm', icon: Sun },
  { key: 'evening', label: 'Evening', time: '5pm – 9pm', icon: Sunset },
  { key: 'night', label: 'Night', time: '9pm – 6am', icon: Moon },
]

const nf = new Intl.NumberFormat('en')
const fmtTime = (min) => {
  const m = Math.round(min || 0)
  return m >= 60 ? { big: `${Math.floor(m / 60)}`, unit: 'hr', small: `${m % 60}`, smallUnit: 'min' } : { big: `${m}`, unit: 'min' }
}
const dayOf = (d) => new Date(`${d}T00:00:00`)
const fmtDay = (d) => dayOf(d).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' })
const splitNames = (s) => String(s || '').split(',').map((n) => n.trim()).filter(Boolean)

/** The API may return comma-joined artist names; count each artist individually. */
function individualArtists(list) {
  const map = new Map()
  ;(list || []).forEach((e) => {
    splitNames(e.artistName || e.name).forEach((name) => {
      const key = name.toLowerCase()
      if (key === 'unknown artist') return
      const cur = map.get(key) || { name, plays: 0, image: '' }
      cur.plays += e.playCount || e.count || 1
      if (!cur.image && e.image) cur.image = e.image
      map.set(key, cur)
    })
  })
  return [...map.values()].sort((a, b) => b.plays - a.plays).slice(0, 5)
}

function Card({ title, aside, children, className }) {
  return (
    <Surface level={1} className={cn('sf-stat-panel p-5 sm:p-6', className)}>
      <div className="mb-5 flex items-baseline justify-between gap-3">
        <h2 className="sf-section-title !text-base">{title}</h2>
        {aside && <span className="text-xs text-sf-fg-subtle">{aside}</span>}
      </div>
      {children}
    </Surface>
  )
}

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <Surface level={1} className="sf-kpi-card p-4 sm:p-5">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-sf-fg-subtle">
        <Icon size={14} aria-hidden="true" className="text-sf-accent" /> {label}
      </p>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-sf-fg sm:text-3xl">{value}</p>
      <p className="mt-0.5 truncate text-sm text-sf-fg-muted">{sub}</p>
    </Surface>
  )
}

/** Plays per day. Hover or focus a bar to read it; the busiest day is lit. */
function ActivityChart({ trend }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(1, ...trend.map((t) => t.count))
  const best = trend.reduce((bi, t, i) => (t.count > trend[bi].count ? i : bi), 0)
  const shown = trend[hover ?? best]
  const dense = trend.length > 45
  return (
    <div>
      <p className="mb-3 text-sm text-sf-fg-muted" aria-live="polite">
        <span className="font-semibold text-sf-fg">{fmtDay(shown.date)}</span> · {nf.format(shown.count)} {shown.count === 1 ? 'play' : 'plays'}
        {hover == null && shown.count > 0 && <span className="text-sf-fg-subtle"> · busiest day</span>}
      </p>
      <div
        role="group"
        aria-label={`Plays per day over ${trend.length} days`}
        onMouseLeave={() => setHover(null)}
        className="relative h-44 border-b border-sf-border"
      >
        {[0.5, 1].map((f) => (
          <div key={f} aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-sf-border/70" style={{ bottom: `${f * 100}%` }}>
            <span className="absolute -top-2.5 right-0 bg-sf-surface-1 pl-1 text-[10px] tabular-nums text-sf-fg-subtle">{Math.round(max * f)}</span>
          </div>
        ))}
        <div className={cn('absolute inset-0 flex items-end', dense ? 'gap-px' : 'gap-1.5')}>
          {trend.map((t, i) => (
            <button
              key={t.date}
              type="button"
              aria-label={`${fmtDay(t.date)}: ${t.count} plays`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className="group flex h-full min-w-0 flex-1 cursor-default items-end focus-visible:outline-none"
            >
              <span
                className={cn(
                  'block w-full rounded-t-[3px] transition-[background-color,opacity] duration-150',
                  t.count ? (i === (hover ?? best) ? 'bg-sf-accent' : 'bg-sf-accent/45 group-hover:bg-sf-accent') : 'bg-sf-surface-3',
                )}
                style={{ height: `${t.count ? Math.max((t.count / max) * 100, 4) : 1.5}%` }}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="mt-2 flex justify-between text-xs tabular-nums text-sf-fg-subtle">
        <span>{fmtDay(trend[0].date)}</span>
        <span>{fmtDay(trend[trend.length - 1].date)}</span>
      </div>
    </div>
  )
}

export default function StatsPage() {
  const { user, openAuth } = useOutletContext()
  const { playSong } = usePlayer()
  const toast = useToast()
  const [range, setRange] = useState('7d')
  const [state, setState] = useState({ loading: !!user, error: null, stats: null })
  const [images, setImages] = useState({})
  const [attempt, setAttempt] = useState(0)

  const userId = user ? user.id || user._id : null

  useEffect(() => {
    if (!userId) return undefined
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: null }))
    getListeningAnalytics(userId, range)
      .then((res) => {
        if (cancelled) return
        if (res?.success && res.stats) setState({ loading: false, error: null, stats: res.stats })
        else setState({ loading: false, error: res?.error || 'Could not load your stats', stats: null })
      })
      .catch(() => !cancelled && setState({ loading: false, error: 'Could not reach the server', stats: null }))
    return () => { cancelled = true }
  }, [userId, range, attempt])

  const { loading, error, stats } = state
  const artists = useMemo(() => individualArtists(stats?.topArtists), [stats])

  // Fill in artist photos the stats payload doesn't include.
  useEffect(() => {
    const missing = artists.filter((a) => !a.image && !images[a.name.toLowerCase()])
    if (!missing.length) return undefined
    let cancelled = false
    Promise.all(missing.map(async (a) => {
      try {
        const hit = (await searchArtists(a.name, 0, 1))?.data?.results?.[0]
        const img = hit?.image?.[2]?.url || hit?.image?.[1]?.url || hit?.image?.[0]?.url
        return img ? [a.name.toLowerCase(), img] : null
      } catch { return null }
    })).then((pairs) => {
      if (!cancelled) setImages((prev) => ({ ...prev, ...Object.fromEntries(pairs.filter(Boolean)) }))
    })
    return () => { cancelled = true }
  }, [artists, images])

  const playTop = async (s) => {
    try {
      const res = await getSong(s.songId)
      if (res?.success && res.data) playSong(res.data)
      else toast.error('Could not load that song')
    } catch { toast.error('Could not load that song') }
  }

  const trend = stats?.trend || []
  const slots = stats?.timeOfDay || {}
  const slotTotal = SLOTS.reduce((n, s) => n + (slots[s.key] || 0), 0) || 1
  const peak = SLOTS.map((s) => [s, slots[s.key] || 0]).sort((a, b) => b[1] - a[1])[0]
  const activeDays = trend.filter((t) => t.count > 0).length
  const streak = (() => { let n = 0; for (let i = trend.length - 1; i >= 0 && trend[i].count > 0; i -= 1) n += 1; return n })()
  const time = fmtTime(stats?.totalMinutes)
  const rangeLabel = RANGES.find((r) => r.id === range)?.label.toLowerCase()
  const topSongs = (stats?.topSongs || []).slice(0, 5)
  const maxSong = Math.max(1, ...topSongs.map((s) => s.playCount))
  const lead = artists[0]
  const artistTotal = artists.reduce((n, a) => n + a.plays, 0) || 1

  return (
    <div>
      <header className="sf-page-header mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="sf-eyebrow">Listening insights</p>
          <h1 className="sf-page-title mt-1.5">Your stats</h1>
        </div>
        {user && <Tabs tabs={RANGES} value={range} onChange={setRange} label="Time range" />}
      </header>

      {!user && (
        <Surface level={1} className="sf-empty sf-empty-state flex flex-col items-center gap-3 px-6 py-14 text-center">
          <BarChart3 size={28} aria-hidden="true" className="text-sf-fg-subtle" />
          <h2 className="text-base font-semibold text-sf-fg">Sign in to see your stats</h2>
          <p className="max-w-sm text-sm text-sf-fg-muted">Listening time, top artists and songs are tracked on your account.</p>
          <Button variant="primary" onClick={openAuth}>Sign in</Button>
        </Surface>
      )}

      {user && loading && (
        <div className="space-y-4" aria-busy="true" aria-label="Loading stats">
          <Skeleton className="h-44" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>
          <Skeleton className="h-64" />
        </div>
      )}

      {user && error && !loading && <ErrorState title="Couldn't load your stats" message={error} onRetry={() => setAttempt((a) => a + 1)} />}

      {user && stats && !loading && stats.totalPlays === 0 && (
        <Surface level={1} className="sf-empty flex flex-col items-center gap-2 px-6 py-14 text-center">
          <BarChart3 size={28} aria-hidden="true" className="text-sf-fg-subtle" />
          <p className="text-sm text-sf-fg-muted">Nothing played in the last {rangeLabel === 'all time' ? 'while' : rangeLabel}. Play something and it will show up here.</p>
        </Surface>
      )}

      {user && stats && !loading && stats.totalPlays > 0 && (
        <div className="space-y-4">
          <Surface level={1} className="sf-stat-hero relative overflow-hidden p-6 sm:p-8">
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-sf-accent/20 blur-3xl" />
            <p className="relative text-sm font-medium text-sf-fg-muted">{range === 'all' ? 'In total you have listened for' : `In the last ${rangeLabel} you listened for`}</p>
            <p className="relative mt-2 flex flex-wrap items-baseline gap-x-2 tabular-nums">
              <span className="text-6xl font-semibold tracking-tight text-sf-fg sm:text-7xl">{nf.format(time.big)}</span>
              <span className="text-xl font-medium text-sf-fg-muted">{time.unit}</span>
              {time.small && <><span className="ml-2 text-4xl font-semibold text-sf-fg sm:text-5xl">{time.small}</span><span className="text-xl font-medium text-sf-fg-muted">{time.smallUnit}</span></>}
            </p>
            <p className="relative mt-3 text-sm text-sf-fg-muted">
              across {nf.format(stats.totalPlays)} plays{lead ? <>, mostly <span className="font-semibold text-sf-fg">{lead.name}</span></> : null}.
            </p>
          </Surface>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat icon={Play} label="Plays" value={nf.format(stats.totalPlays)} sub="Songs played" />
            <Stat icon={Clock} label="Per day" value={`${nf.format(Math.round((stats.totalMinutes || 0) / Math.max(trend.length, 1)))} min`} sub={`over ${trend.length} days`} />
            <Stat icon={CalendarDays} label="Active days" value={`${activeDays}/${trend.length}`} sub="Days with music" />
            <Stat icon={Flame} label="Streak" value={`${streak} ${streak === 1 ? 'day' : 'days'}`} sub={streak ? 'Up to today' : 'Play today to start one'} />
          </div>

          {trend.length > 0 && (
            <Card title="Activity" aside="Plays per day"><ActivityChart trend={trend} /></Card>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Top artists">
              {artists.length === 0 ? <p className="text-sm text-sf-fg-muted">No data yet.</p> : (
                <ol className="space-y-3">
                  {artists.map((a, i) => (
                    <li key={a.name} className="flex items-center gap-3">
                      <span className="w-4 text-sm tabular-nums text-sf-fg-subtle">{i + 1}</span>
                      <Cover round src={a.image || images[a.name.toLowerCase()]} sizes="56px" alt="" className={cn('shrink-0', i === 0 ? 'size-14' : 'size-10')} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className={cn('truncate font-medium text-sf-fg', i === 0 ? 'text-base' : 'text-sm')}>{a.name}</span>
                          <span className="shrink-0 text-xs tabular-nums text-sf-fg-muted">{nf.format(a.plays)} plays</span>
                        </div>
                        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-sf-surface-3">
                          <div className="h-full rounded-full sf-accent-fill" style={{ width: `${(a.plays / artistTotal) * 100}%` }} />
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </Card>

            <Card title="Top songs">
              {topSongs.length === 0 ? <p className="text-sm text-sf-fg-muted">No data yet.</p> : (
                <ol className="-mx-2 space-y-0.5">
                  {topSongs.map((s, i) => (
                    <li key={s.songId}>
                      <button
                        type="button"
                        onClick={() => playTop(s)}
                        aria-label={`Play ${s.songName}`}
                        className="group flex w-full cursor-pointer items-center gap-3 rounded-sf-md px-2 py-2 text-left sf-transition hover:bg-sf-surface-2"
                      >
                        <span className="relative grid w-4 place-items-center text-sm tabular-nums text-sf-fg-subtle">
                          <span className="group-hover:opacity-0">{i + 1}</span>
                          <Play size={14} aria-hidden="true" className="absolute text-sf-accent opacity-0 group-hover:opacity-100" fill="currentColor" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-sf-fg">{s.songName}</span>
                          <span className="block truncate text-xs text-sf-fg-muted">{s.artistName}</span>
                        </span>
                        <span className="hidden w-16 sm:block" aria-hidden="true">
                          <span className="block h-1 overflow-hidden rounded-full bg-sf-surface-3"><span className="block h-full rounded-full sf-accent-fill" style={{ width: `${(s.playCount / maxSong) * 100}%` }} /></span>
                        </span>
                        <span className="w-14 text-right text-xs tabular-nums text-sf-fg-muted">{nf.format(s.playCount)} plays</span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>

          <Card title="When you listen" aside={peak?.[1] ? `Mostly in the ${peak[0].label.toLowerCase()}` : undefined}>
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {SLOTS.map(({ key, label, time: range2, icon: Icon }) => {
                const n = slots[key] || 0
                const on = peak?.[0].key === key && n > 0
                return (
                  <li key={key} className={cn('rounded-sf-lg border p-4', on ? 'border-sf-accent/60 bg-sf-accent/10' : 'border-sf-border bg-sf-surface-2/60')}>
                    <Icon size={18} aria-hidden="true" className={on ? 'text-sf-accent' : 'text-sf-fg-muted'} />
                    <p className="mt-3 text-2xl font-semibold tabular-nums text-sf-fg">{Math.round((n / slotTotal) * 100)}%</p>
                    <p className="text-sm font-medium text-sf-fg">{label}</p>
                    <p className="text-xs text-sf-fg-subtle">{range2} · {nf.format(n)} plays</p>
                  </li>
                )
              })}
            </ul>
          </Card>
        </div>
      )}
    </div>
  )
}
