/** Works out each song's best part once, two at a time, and remembers it. */
import { getSong } from '@/lib/api'
import { fetchLyrics } from './useLyrics'
import { analyseAudio, audioUrls, findHook, toBars } from './clip'

const KEY = 'saafy_clips_v1'
const MAX = 200

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }

export const cachedClip = (id, length) => read()[`${id}:${length}`] || null

const remember = (key, value) => {
  const all = read()
  all[key] = value
  const keys = Object.keys(all)
  keys.slice(0, Math.max(0, keys.length - MAX)).forEach((k) => delete all[k])
  try { localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* storage full or private */ }
}

/** The song with its audio addresses, looked up if it was saved without them. */
export async function withAudio(song) {
  if (audioUrls(song).high) return song
  const res = await getSong(String(song.id))
  if (res?.data && audioUrls(res.data).high) return res.data
  throw new Error('No audio for this song')
}

let running = 0
const waiting = []
const next = () => {
  if (running >= 2 || !waiting.length) return
  const job = waiting.shift()
  if (job.signal.aborted) { next(); return }
  running += 1
  job.run().then(job.resolve, job.reject).finally(() => { running -= 1; next() })
}

async function work(song, length, signal) {
  const full = await withAudio(song)
  const [audio, lyrics] = await Promise.all([
    analyseAudio(audioUrls(full).low, signal).catch((e) => { if (signal.aborted) throw e; return null }),
    fetchLyrics(full).catch(() => null),
  ])
  const duration = audio?.duration || Number(full.duration) || 0
  const hook = findHook({ lines: lyrics?.lines, synced: lyrics?.synced, energy: audio?.energy, duration, length })
  const end = hook.start + length
  const line = lyrics?.synced ? lyrics.lines.find((l) => l.time >= hook.start - 0.5 && l.time < end && l.text !== '♪')?.text : ''
  // Bars show the clip itself, not the whole song.
  const part = audio?.energy.slice(Math.floor(hook.start * 2), Math.ceil(end * 2))
  const clip = { start: hook.start, from: hook.from, line: line || '', bars: toBars(part, 32).map((v) => Math.round(v * 100) / 100) }
  if (audio) remember(`${song.id}:${length}`, clip)
  return clip
}

export function findClip(song, length, signal) {
  const hit = cachedClip(song.id, length)
  if (hit) return Promise.resolve(hit)
  return new Promise((resolve, reject) => {
    waiting.push({ run: () => work(song, length, signal), signal, resolve, reject })
    next()
  })
}
