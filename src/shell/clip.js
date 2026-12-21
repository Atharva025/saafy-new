/** Finding the "best part" of a song, and the helpers the clip picker shares. */

export const CLIP_LENGTHS = [15, 30, 60]
export const BARS = 120

export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

const kbps = (q) => parseInt(String(q?.quality || '').match(/\d+/)?.[0] || '0', 10)

/** `low` is a small file for analysis, `high` is what you hear. Same timing in both. */
export function audioUrls(song) {
  if (Array.isArray(song?.downloadUrl) && song.downloadUrl.length) {
    const sorted = [...song.downloadUrl].sort((a, b) => kbps(a) - kbps(b))
    const url = (x) => x?.url || x?.link || null
    return { low: url(sorted[Math.min(1, sorted.length - 1)]), high: url(sorted[sorted.length - 1]) }
  }
  const one = [song?.downloadUrl, song?.url, song?.audioUrl, song?.download_url].find((v) => typeof v === 'string' && v) || null
  return { low: one, high: one }
}

/** Loudness (RMS) for every half second, plus the duration. */
export async function analyseAudio(url, signal) {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Audio request failed (${res.status})`)
  const bytes = await res.arrayBuffer()
  const Ctx = window.AudioContext || window.webkitAudioContext
  const ctx = new Ctx()
  try {
    const buffer = await ctx.decodeAudioData(bytes)
    const data = buffer.getChannelData(0)
    const size = Math.floor(buffer.sampleRate / 2)
    const energy = []
    for (let i = 0; i < data.length; i += size) {
      const end = Math.min(i + size, data.length)
      let sum = 0
      let n = 0
      for (let j = i; j < end; j += 8) { sum += data[j] * data[j]; n += 1 }
      energy.push(Math.sqrt(sum / Math.max(n, 1)))
    }
    return { energy, duration: buffer.duration }
  } finally {
    ctx.close()
  }
}

/** Squash the half-second energies into a fixed number of waveform bars (0..1). */
export function toBars(energy, count = BARS) {
  if (!energy?.length) return Array.from({ length: count }, () => 0.25)
  const max = Math.max(...energy) || 1
  return Array.from({ length: count }, (_, i) => {
    const a = Math.floor((i / count) * energy.length)
    const b = Math.max(a + 1, Math.floor(((i + 1) / count) * energy.length))
    const slice = energy.slice(a, b)
    return slice.reduce((n, v) => n + v, 0) / slice.length / max
  })
}

const normalise = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim()

/** Each lyric line weighted by how often it comes back (choruses repeat). */
function repeatedLines(lines) {
  const counts = new Map()
  lines.forEach((l) => {
    const key = normalise(l.text)
    if (key.length > 3) counts.set(key, (counts.get(key) || 0) + 1)
  })
  return lines.map((l) => ({ time: l.time, weight: Math.max((counts.get(normalise(l.text)) || 1) - 1, 0) }))
}

/**
 * The most likely hook of `length` seconds: the stretch with the most repeated
 * lyrics, weighed together with loudness. Either input may be missing.
 */
export function findHook({ lines = [], synced = false, energy, duration, length }) {
  const last = Math.max(0, Math.floor(duration - length))
  if (!last) return { start: 0, from: 'start' }
  const weighted = synced ? repeatedLines(lines) : []
  const hasLyrics = weighted.some((l) => l.weight > 0)
  const hasEnergy = !!energy?.length
  if (!hasLyrics && !hasEnergy) return { start: Math.min(last, Math.round(duration * 0.3)), from: 'guess' }

  // Candidates begin on a lyric line when we have them, else every second.
  const starts = hasLyrics
    ? weighted.map((l) => Math.max(0, l.time - 0.4)).filter((t) => t <= last)
    : Array.from({ length: last + 1 }, (_, i) => i)
  if (!starts.length) starts.push(0)

  const lyricScore = (s) => weighted.reduce((n, l) => (l.time >= s && l.time < s + length - 2 ? n + l.weight : n), 0)
  const loudness = (s) => {
    if (!hasEnergy) return 0
    const slice = energy.slice(Math.floor(s * 2), Math.floor((s + length) * 2))
    return slice.reduce((n, v) => n + v, 0) / Math.max(slice.length, 1)
  }
  const topLyric = Math.max(1, ...starts.map(lyricScore))
  const topLoud = Math.max(1e-6, ...starts.map(loudness))

  let best = starts[0]
  let bestScore = -1
  starts.forEach((s) => {
    // A small penalty for the intro, where hooks rarely are.
    const score = (hasLyrics ? (lyricScore(s) / topLyric) * 0.65 : 0) + (loudness(s) / topLoud) * (hasLyrics ? 0.35 : 1) - (s < 12 ? 0.15 : 0)
    if (score > bestScore) { bestScore = score; best = s }
  })
  return { start: Math.round(best * 10) / 10, from: hasLyrics ? 'lyrics' : 'loudness' }
}

export const clipLink = (id, start, length) =>
  `${window.location.origin}${window.location.pathname}#/clip/${encodeURIComponent(id)}?s=${Math.round(start)}&d=${length}`

export const openClip = (song) => window.dispatchEvent(new CustomEvent('saafy-clip', { detail: song }))
