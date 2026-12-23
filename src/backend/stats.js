// Turns a user's play log into everything the stats page draws. Pure, so it can be tested without a database.
const DAY = 24 * 60 * 60 * 1000
const IST = 5.5 * 60 * 60 * 1000 // listening days and hours are reported in India time

const local = (date) => new Date(new Date(date).getTime() + IST)
const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10)
const slotOf = (h) => (h >= 6 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'afternoon' : h >= 17 && h < 21 ? 'evening' : 'night')
const namesOf = (s) => String(s || '').split(',').map((n) => n.trim()).filter((n) => n && n.toLowerCase() !== 'unknown artist')
const minutes = (logs) => Math.round(logs.reduce((n, l) => n + (Number(l.duration) || 0), 0) / 60)

function streaks(days, today) {
  let longest = 0
  let run = 0
  let prev = null
  for (const key of [...days].sort()) {
    const t = Date.parse(key)
    run = prev !== null && t - prev === DAY ? run + 1 : 1
    longest = Math.max(longest, run)
    prev = t
  }
  // a streak survives until a whole day has gone by without music
  const alive = prev !== null && Date.parse(today) - prev <= DAY
  return { current: alive ? run : 0, longest }
}

export function summarise(allLogs, range = 'all', now = Date.now()) {
  const span = range === '7d' ? 7 : range === '30d' ? 30 : 0
  const today = dayKey(now + IST)
  const all = [...allLogs].sort((a, b) => new Date(a.playedAt) - new Date(b.playedAt))
  // ranges are whole days ending today, so totals always match the daily chart
  const start = span ? Date.parse(today) - (span - 1) * DAY : -Infinity
  const logs = all.filter((l) => local(l.playedAt).getTime() >= start)
  const before = span
    ? all.filter((l) => { const t = local(l.playedAt).getTime(); return t >= start - span * DAY && t < start })
    : []
  const heardBefore = new Set(all.filter((l) => local(l.playedAt).getTime() < start).map((l) => l.songId))

  const songs = new Map()
  const artists = new Map()
  const byDay = new Map()
  const timeOfDay = { morning: 0, afternoon: 0, evening: 0, night: 0 }
  const heatmap = Array.from({ length: 7 }, () => Array(24).fill(0)) // Monday first
  let firstListens = 0

  for (const l of logs) {
    const at = local(l.playedAt)
    const hour = at.getUTCHours()
    timeOfDay[slotOf(hour)] += 1
    heatmap[(at.getUTCDay() + 6) % 7][hour] += 1

    const key = at.toISOString().slice(0, 10)
    const day = byDay.get(key) || { count: 0, seconds: 0 }
    day.count += 1
    day.seconds += Number(l.duration) || 0
    byDay.set(key, day)

    let song = songs.get(l.songId)
    if (!song) {
      if (!heardBefore.has(l.songId)) firstListens += 1
      song = { songId: l.songId, songName: l.songName, artistName: l.artistName, image: '', playCount: 0 }
      songs.set(l.songId, song)
    }
    song.playCount += 1
    const image = l.song?.image
    if (!song.image && image) song.image = typeof image === 'string' ? image : image.at(-1)?.url || image.at(-1)?.link || ''

    for (const name of namesOf(l.artistName)) {
      const id = name.toLowerCase()
      const artist = artists.get(id) || { artistName: name, playCount: 0 }
      artist.playCount += 1
      artists.set(id, artist)
    }
  }

  const firstDay = span ? Date.parse(dayKey(start)) : logs.length ? Date.parse(dayKey(local(logs[0].playedAt))) : Date.parse(today)
  const trend = []
  for (let t = firstDay; t <= Date.parse(today); t += DAY) {
    const day = byDay.get(dayKey(t))
    trend.push({ date: dayKey(t), count: day?.count || 0, minutes: Math.round((day?.seconds || 0) / 60) })
  }

  const top = (map, n) => [...map.values()].sort((a, b) => b.playCount - a.playCount).slice(0, n)
  return {
    totalPlays: logs.length,
    totalMinutes: minutes(logs),
    previous: span ? { plays: before.length, minutes: minutes(before) } : null,
    uniqueSongs: songs.size,
    uniqueArtists: artists.size,
    newSongs: firstListens,
    streak: streaks(new Set(all.map((l) => dayKey(local(l.playedAt)))), today),
    topArtists: top(artists, 8),
    topSongs: top(songs, 8),
    timeOfDay,
    heatmap,
    trend,
  }
}
