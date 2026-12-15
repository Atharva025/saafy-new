import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Clock, Play, Mic2, Sunrise, Sun, Sunset, Moon, BarChart3, AlertCircle } from 'lucide-react'
import { Button, Surface, Tabs, Cover, Skeleton, cn } from '@/ui'
import { usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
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

function Kpi({ icon: Icon, label, value, sub }) {
  return (
    <Surface level={1} className="p-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-sf-fg-muted">
        <Icon size={16} aria-hidden="true" className="text-sf-accent" /> {label}
      </div>
      <p className="mt-2 truncate text-2xl font-semibold tabular-nums tracking-tight text-sf-fg">{value}</p>
      <p className="mt-1 truncate text-sm text-sf-fg-subtle">{sub}</p>
    </Surface>
  )
}

function Panel({ title, children, className }) {
  return (
    <Surface level={1} className={cn('p-5', className)}>
      <h2 className="mb-4 text-base font-bold text-sf-fg">{title}</h2>
      {children}
    </Surface>
  )
}

export default function StatsPage() {
  const { user, openAuth } = useOutletContext()
  const { playSong } = usePlayer()
  const toast = useToast()
  const [range, setRange] = useState('7d')
  const [state, setState] = useState({ loading: !!user, error: null, stats: null })
  const [images, setImages] = useState({})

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
  }, [userId, range])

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
  const maxTrend = Math.max(1, ...trend.map((t) => t.count))
  const slots = stats?.timeOfDay || {}
  const maxSlot = Math.max(1, ...SLOTS.map((s) => slots[s.key] || 0))
  const peak = SLOTS.map((s) => [s, slots[s.key] || 0]).sort((a, b) => b[1] - a[1])[0]

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="sf-page-title">Your stats</h1>
          <p className="mt-1 text-sm text-sf-fg-muted">What you've been listening to.</p>
        </div>
        {user && <Tabs tabs={RANGES} value={range} onChange={setRange} label="Time range" />}
      </div>

      {!user && (
        <Surface level={1} className="sf-empty flex flex-col items-center gap-3 px-6 py-14 text-center">
          <BarChart3 size={28} aria-hidden="true" className="text-sf-fg-subtle" />
          <h2 className="text-base font-semibold text-sf-fg">Sign in to see your stats</h2>
          <p className="max-w-sm text-sm text-sf-fg-muted">Listening time, top artists and songs are tracked on your account.</p>
          <Button variant="primary" onClick={openAuth}>Sign in</Button>
        </Surface>
      )}

      {user && loading && (
        <div className="space-y-4" aria-busy="true" aria-label="Loading stats">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>
          <Skeleton className="h-56" />
        </div>
      )}

      {user && error && !loading && (
        <Surface level={1} className="flex items-center gap-3 px-5 py-4 text-sm text-sf-fg-muted" role="alert">
          <AlertCircle size={20} aria-hidden="true" className="text-sf-danger" /> {error}
        </Surface>
      )}

      {user && stats && !loading && stats.totalPlays === 0 && (
        <Surface level={1} className="sf-empty px-6 py-14 text-center text-sm text-sf-fg-muted">
          No plays in this period yet. Play something and it will show up here.
        </Surface>
      )}

      {user && stats && !loading && stats.totalPlays > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Kpi icon={Clock} label="Listening time" value={`${nf.format(stats.totalMinutes)} min`} sub="This period" />
            <Kpi icon={Play} label="Plays" value={nf.format(stats.totalPlays)} sub="Tracks played" />
            <Kpi icon={Mic2} label="Top artist" value={artists[0]?.name || '—'} sub={artists[0] ? `${nf.format(artists[0].plays)} plays` : 'No data'} />
            <Kpi icon={peak?.[0].icon || Sun} label="Peak time" value={peak?.[1] ? peak[0].label : '—'} sub={peak?.[1] ? peak[0].time : 'No data'} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Activity">
              {trend.length === 0 ? (
                <p className="py-8 text-center text-sm text-sf-fg-muted">No activity in this period.</p>
              ) : (
                <>
                  <div
                    role="img"
                    aria-label={`Plays per day over ${trend.length} days. Busiest day had ${maxTrend} plays.`}
                    className="flex h-36 items-end gap-1"
                  >
                    {trend.map((t) => (
                      <div key={t.date} title={`${t.date}: ${t.count} plays`} className="flex h-full flex-1 items-end">
                        <div
                          className={cn('w-full rounded-t-sm sf-transition', t.count ? 'bg-sf-accent hover:bg-sf-accent-hover' : 'bg-sf-surface-3')}
                          style={{ height: `${Math.max((t.count / maxTrend) * 100, t.count ? 4 : 1.5)}%` }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex justify-between text-xs tabular-nums text-sf-fg-subtle">
                    <span>{trend[0].date.slice(5).replace('-', '/')}</span>
                    <span>{trend[trend.length - 1].date.slice(5).replace('-', '/')}</span>
                  </div>
                </>
              )}
            </Panel>

            <Panel title="When you listen">
              <ul className="space-y-3">
                {SLOTS.map(({ key, label, time, icon: Icon }) => {
                  const n = slots[key] || 0
                  return (
                    <li key={key} className="flex items-center gap-3">
                      <Icon size={18} aria-hidden="true" className="shrink-0 text-sf-fg-muted" />
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex justify-between text-sm">
                          <span className="font-medium text-sf-fg">{label} <span className="text-sf-fg-subtle">{time}</span></span>
                          <span className="tabular-nums text-sf-fg-muted">{nf.format(n)}</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-sf-surface-3">
                          <div className="h-full rounded-full sf-accent-fill" style={{ width: `${(n / maxSlot) * 100}%` }} />
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </Panel>

            <Panel title="Top artists">
              {artists.length === 0 ? <p className="text-sm text-sf-fg-muted">No data yet.</p> : (
                <ol className="space-y-2">
                  {artists.map((a, i) => (
                    <li key={a.name} className="flex items-center gap-3">
                      <span className="w-5 text-sm tabular-nums text-sf-fg-subtle">{i + 1}</span>
                      <Cover round src={a.image || images[a.name.toLowerCase()]} className="size-10 shrink-0" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-sf-fg">{a.name}</span>
                      <span className="text-sm tabular-nums text-sf-fg-muted">{nf.format(a.plays)} plays</span>
                    </li>
                  ))}
                </ol>
              )}
            </Panel>

            <Panel title="Top songs">
              {!stats.topSongs?.length ? <p className="text-sm text-sf-fg-muted">No data yet.</p> : (
                <ol className="space-y-1">
                  {stats.topSongs.slice(0, 5).map((s, i) => (
                    <li key={s.songId}>
                      <button
                        type="button"
                        onClick={() => playTop(s)}
                        aria-label={`Play ${s.songName}`}
                        className="group flex w-full items-center gap-3 rounded-sf-md px-1 py-1.5 text-left cursor-pointer sf-transition hover:bg-sf-surface-2"
                      >
                        <span className="w-5 text-sm tabular-nums text-sf-fg-subtle">{i + 1}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-sf-fg">{s.songName}</span>
                          <span className="block truncate text-sm text-sf-fg-muted">{s.artistName}</span>
                        </span>
                        <span className="text-sm tabular-nums text-sf-fg-muted">{nf.format(s.playCount)} plays</span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  )
}
