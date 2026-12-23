import { useState } from 'react'
import { cn, FOCUS_RING } from '@/ui'
import { DAYS, duration, fmtDay, hourLabel, nf, plays } from './format'

/** The one card style of the report: flat, a hairline edge, no glass or gradients. */
export const CARD = 'min-w-0 rounded-2xl border border-sf-border/80 bg-sf-surface-1'
export const EYEBROW = 'text-[11px] font-semibold uppercase tracking-[0.14em] text-sf-fg-subtle'

export function Panel({ title, note, children, className }) {
  return (
    <section className={cn(CARD, 'flex flex-col', className)}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-sf-border/70 px-5 py-4">
        <h2 className="text-[15px] font-semibold tracking-tight text-sf-fg">{title}</h2>
        {note && <p className="text-xs text-sf-fg-subtle">{note}</p>}
      </header>
      <div className="flex flex-1 flex-col justify-center p-5">{children}</div>
    </section>
  )
}

/** Minutes listened, one slim bar per day (or week, or month). Point at one to read it. */
export function TrendChart({ points, unit }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(1, ...points.map((p) => p.minutes))
  const best = points.reduce((bi, p, i) => (p.minutes > points[bi].minutes ? i : bi), 0)
  const at = hover ?? best
  const shown = points[at]
  const short = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en', { day: 'numeric', month: 'short' })
  const when = shown.from === shown.to ? fmtDay(shown.from) : `${short(shown.from)} – ${short(shown.to)}`
  // a week names every day; longer ranges only need their two ends
  const week = points.length <= 8

  const keys = (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!move) return
    e.preventDefault()
    setHover(Math.min(points.length - 1, Math.max(0, at + move)))
  }

  return (
    <div className="flex h-full min-w-0 flex-col">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-[13px] font-semibold text-sf-fg">Per {unit}</h2>
        <p className="text-xs tabular-nums text-sf-fg-muted" aria-live="polite">
          {hover == null && 'Best: '}{when} · <span className="font-semibold text-sf-fg">{duration(shown.minutes)}</span> · {plays(shown.count)}
        </p>
      </div>
      <div
        tabIndex={0}
        role="img"
        aria-label={`Minutes listened per ${unit}. Use the left and right arrow keys to read each ${unit}.`}
        onPointerLeave={() => setHover(null)}
        onKeyDown={keys}
        onBlur={() => setHover(null)}
        className={cn('mt-3 flex min-h-24 flex-1 items-stretch border-b border-sf-border', points.length > 40 ? 'gap-px' : 'gap-1', FOCUS_RING)}
      >
        {points.map((p, i) => (
          <span key={p.from} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)} className="relative min-w-0 flex-1">
            <span
              className={cn('absolute bottom-0 left-1/2 w-full max-w-6 -translate-x-1/2 rounded-t', !p.minutes ? 'bg-sf-fg/10' : i === at ? 'bg-sf-accent' : 'bg-sf-accent/40')}
              style={{ height: p.minutes ? `${Math.max((p.minutes / max) * 100, 4)}%` : '2px' }}
            />
          </span>
        ))}
      </div>
      <div aria-hidden="true" className={cn('mt-1.5 flex text-[11px] text-sf-fg-subtle', week ? 'gap-1' : 'justify-between')}>
        {week
          ? points.map((p) => <span key={p.from} className="min-w-0 flex-1 truncate text-center">{fmtDay(p.from).slice(0, 3)}</span>)
          : <><span>{short(points[0].from)}</span><span>{short(points[points.length - 1].to)}</span></>}
      </div>
    </div>
  )
}

/** Share of plays by part of day, as a ring with its own legend. */
export function DayRing({ slots, total }) {
  let used = 0
  const top = slots.reduce((a, b) => (b.value > a.value ? b : a))
  const tone = [100, 70, 45, 24]
  const ranked = [...slots].sort((a, b) => b.value - a.value).map((s) => s.name)
  const colour = (s) => `color-mix(in srgb, var(--sf-accent) ${tone[ranked.indexOf(s.name)]}%, var(--sf-surface-1))`
  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative size-40">
        <svg viewBox="0 0 42 42" aria-hidden="true" className="!h-full !w-full -rotate-90">
          <circle cx="21" cy="21" r="18" fill="none" stroke="var(--sf-surface-3)" strokeWidth="4" />
          {slots.map((s) => {
            const part = (s.value / (total || 1)) * 100
            const offset = used
            used += part
            return part > 0 ? <circle key={s.name} cx="21" cy="21" r="18" fill="none" pathLength="100" stroke={colour(s)} strokeWidth="4" strokeDasharray={`${Math.max(part - 0.8, 0.4)} 100`} strokeDashoffset={-offset} /> : null
          })}
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <p className="text-2xl font-semibold tabular-nums tracking-tight text-sf-fg">{Math.round((top.value / (total || 1)) * 100)}%</p>
          <p className="text-xs text-sf-fg-muted">{top.name.toLowerCase()}</p>
        </div>
      </div>
      <ul className="w-full">
        {slots.map((s) => (
          <li key={s.name} className="flex items-center gap-2.5 border-t border-sf-border/60 py-2 text-sm first:border-t-0">
            <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: colour(s) }} />
            <span className="text-sf-fg">{s.name}</span>
            <span className="text-xs text-sf-fg-subtle">{s.time}</span>
            <span className="ml-auto tabular-nums text-sf-fg-muted">{Math.round((s.value / (total || 1)) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Every hour of the week. The stronger the colour, the more you played then. */
export function WeekClock({ heatmap }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(1, ...heatmap.flat())
  const fill = (n) => (n ? `color-mix(in srgb, var(--sf-accent) ${Math.round(22 + (n / max) * 78)}%, transparent)` : 'color-mix(in srgb, var(--sf-fg) 6%, transparent)')
  const read = ([d, h]) => `${DAYS[d]}, ${hourLabel(h)} – ${hourLabel((h + 1) % 24)}: ${plays(heatmap[d][h])}`

  return (
    <div>
      <p className="mb-3 min-h-5 text-sm text-sf-fg-muted" aria-live="polite">{hover ? read(hover) : 'Tap or point at a square to read it'}</p>
      <div aria-hidden="true" onPointerLeave={() => setHover(null)} className="grid grid-cols-[2rem_repeat(24,minmax(0,1fr))] gap-[2px]">
        {heatmap.map((row, d) => [
          <span key={`d${d}`} className="self-center text-[11px] text-sf-fg-subtle">{DAYS[d].slice(0, 3)}</span>,
          ...row.map((n, h) => (
            <span
              key={`${d}-${h}`}
              onPointerEnter={() => setHover([d, h])}
              onPointerDown={() => setHover([d, h])}
              className={cn('aspect-square rounded-[3px] max-sm:aspect-[1/2]', hover?.[0] === d && hover?.[1] === h && 'ring-2 ring-sf-fg')}
              style={{ backgroundColor: fill(n) }}
            />
          )),
        ])}
        <span />
        {[0, 6, 12, 18].map((h) => (
          <span key={h} className="col-span-6 pt-1 text-[11px] text-sf-fg-subtle">{hourLabel(h)}</span>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-sf-fg-subtle">
        Less
        {[0, 0.25, 0.5, 0.75, 1].map((f) => <span key={f} aria-hidden="true" className="size-3 rounded-[3px]" style={{ backgroundColor: fill(f * max) }} />)}
        More
      </div>
      <table className="sr-only">
        <caption>Plays by weekday and part of day</caption>
        <thead><tr><th>Day</th><th>Night</th><th>Morning</th><th>Afternoon</th><th>Evening</th></tr></thead>
        <tbody>
          {heatmap.map((row, d) => (
            <tr key={DAYS[d]}><th>{DAYS[d]}</th>{[[0, 6], [6, 12], [12, 18], [18, 24]].map(([a, b]) => <td key={a}>{row.slice(a, b).reduce((s, n) => s + n, 0)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Total plays on each weekday, with the strongest one lit. */
export function WeekdayBars({ heatmap }) {
  const totals = heatmap.map((row) => row.reduce((n, v) => n + v, 0))
  const max = Math.max(1, ...totals)
  return (
    <ul className="flex h-44 items-stretch gap-3">
      {totals.map((n, d) => (
        <li key={DAYS[d]} title={`${DAYS[d]}: ${plays(n)}`} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
          <span className="text-xs tabular-nums text-sf-fg-muted">{nf.format(n)}</span>
          <span aria-hidden="true" className={cn('w-full max-w-7 rounded-t-md', n === max ? 'bg-sf-accent' : 'bg-sf-fg/10')} style={{ height: `${Math.max((n / max) * 72, 2)}%` }} />
          <span className="text-[11px] text-sf-fg-subtle"><span aria-hidden="true">{DAYS[d].slice(0, 3)}</span><span className="sr-only">{DAYS[d]}</span></span>
        </li>
      ))}
    </ul>
  )
}
