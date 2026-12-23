export const nf = new Intl.NumberFormat('en')
export const plays = (n) => `${nf.format(n)} ${n === 1 ? 'play' : 'plays'}`
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`
export const fmtDay = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' })
export const duration = (min) => {
  const m = Math.round(min || 0)
  return m >= 60 ? `${nf.format(Math.floor(m / 60))}h ${m % 60}m` : `${m}m`
}

/** Long histories are drawn a week or a month per point so the line stays readable. */
export function buckets(trend) {
  const size = trend.length > 400 ? 30 : trend.length > 70 ? 7 : 1
  const out = []
  // counted back from today so the newest point is always a full one
  for (let end = trend.length; end > 0; end -= size) {
    const part = trend.slice(Math.max(0, end - size), end)
    out.unshift({
      from: part[0].date,
      to: part[part.length - 1].date,
      count: part.reduce((n, d) => n + d.count, 0),
      minutes: part.reduce((n, d) => n + (d.minutes || 0), 0),
    })
  }
  return { points: out, unit: size === 30 ? 'month' : size === 7 ? 'week' : 'day' }
}
