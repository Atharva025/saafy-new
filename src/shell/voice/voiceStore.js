import { useSyncExternalStore } from 'react'
import { naturalWanted, prepareVoice, rememberNatural } from './speak'

// Voice mode: record, transcribe on this device, hand the words to the assistant.
// phase: idle | loading | listening | transcribing | thinking | speaking

// What language you speak. The speech model needs to be told, and guessing wrong ruins the result.
export const VOICE_LANGUAGES = [{ id: 'en', short: 'EN', label: 'English' }, { id: 'hi', short: 'हि', label: 'Hindi' }, { id: 'mr', short: 'म', label: 'Marathi' }]
export const getVoiceLanguage = () => {
  try { const v = localStorage.getItem('saafy_voice_lang'); return VOICE_LANGUAGES.some((l) => l.id === v) ? v : 'en' } catch { return 'en' }
}
export const setVoiceLanguage = (id) => {
  try { localStorage.setItem('saafy_voice_lang', id) } catch { /* private mode */ }
  set({ language: id })
}

let state = { phase: 'idle', percent: 0, transcript: '', note: '', level: 0, language: getVoiceLanguage(), natural: false, held: false }
const listeners = new Set()
const set = (next) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}
// Whether answers are read in the natural voice: on by default only with a graphics chip.
export const setNatural = (on) => { rememberNatural(on); set({ natural: on }); if (on) prepareVoice() }
naturalWanted().then((on) => set({ natural: on }))

export const useVoice = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)
export const setVoice = set
export const resetVoice = () => set({ phase: 'idle', percent: 0, transcript: '', note: '', level: 0 })

export const voiceSupported = () =>
  typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined' && typeof Worker !== 'undefined'

// ── Whisper, in a worker so the page never freezes ───────────────────────────
let worker = null
let nextId = 1
const waiting = new Map()
let ready = null

function startWorker() {
  if (worker) return worker
  worker = new Worker(new URL('./whisper.worker.js', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }) => {
    if (data.type === 'progress') set({ percent: data.percent })
    else if (data.type === 'ready') { ready?.resolve(); ready = null }
    else if (data.type === 'model') set({ model: data.name })
    else if (data.type === 'text' || data.type === 'error') {
      const job = waiting.get(data.id)
      waiting.delete(data.id)
      if (data.type === 'error') {
        if (!data.id) { ready?.reject(new Error(data.message)); ready = null; worker?.terminate(); worker = null }
        job?.reject(new Error(data.message))
      } else job?.resolve(data.text)
    }
  }
  worker.onerror = () => { ready?.reject(new Error('Speech model failed to start')); ready = null; worker?.terminate(); worker = null }
  return worker
}

/** Downloads the model the first time (about 80 MB), then it is cached by the browser. */
export function loadModel() {
  if (!ready) {
    let resolve
    let reject
    const promise = new Promise((res, rej) => { resolve = res; reject = rej })
    ready = { promise, resolve, reject }
    startWorker().postMessage({ type: 'load', language: getVoiceLanguage() })
  }
  return ready.promise
}

export const transcribe = async (audio, language = getVoiceLanguage()) => {
  await loadModel().catch(() => {})
  return new Promise((resolve, reject) => {
    const id = nextId++
    waiting.set(id, { resolve, reject })
    startWorker().postMessage({ type: 'transcribe', id, audio, language }, [audio.buffer])
  })
}

// ── Recording ────────────────────────────────────────────────────────────────
const SILENCE_MS = 1300
const GIVE_UP_MS = 7000
const MAX_MS = 25000
const SPEECH_LEVEL = 0.02

let session = null

/** Quiet microphones are the biggest cause of misheard words, so bring the level up and trim the silence. */
function tidy(samples) {
  const edge = (from, to, step) => { for (let i = from; i !== to; i += step) if (Math.abs(samples[i]) > 0.015) return i; return from }
  const pad = 4800 // 0.3 s
  const start = Math.max(0, edge(0, samples.length, 1) - pad)
  const end = Math.min(samples.length, edge(samples.length - 1, -1, -1) + pad)
  const speech = end > start ? samples.slice(start, end) : samples
  const peak = speech.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
  if (peak > 0.001) { const gain = Math.min(0.95 / peak, 12); for (let i = 0; i < speech.length; i += 1) speech[i] *= gain }
  return speech
}

/** Decodes the recording to what Whisper wants: mono, 16 kHz floats. */
async function toSamples(blob) {
  const context = new AudioContext({ sampleRate: 16000 })
  try {
    const buffer = await context.decodeAudioData(await blob.arrayBuffer())
    return tidy(buffer.getChannelData(0).slice())
  } finally {
    context.close()
  }
}

/**
 * Starts listening. Ends by itself after you stop talking. `onWords` gets what was said.
 * Resolves to false when the microphone can't be used.
 */
export async function startListening(onWords) {
  if (session) return true
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: false, autoGainControl: true } })
  } catch {
    set({ phase: 'idle', note: 'Allow the microphone to talk to Saafy.' })
    return false
  }
  const context = new AudioContext()
  const analyser = context.createAnalyser()
  analyser.fftSize = 1024
  context.createMediaStreamSource(stream).connect(analyser)
  const recorder = new MediaRecorder(stream)
  const chunks = []
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)

  const mine = { cancelled: false, heard: false }
  session = mine
  const began = Date.now()
  let quietSince = Date.now()
  const samples = new Float32Array(analyser.fftSize)

  const finish = (send) => {
    clearInterval(timer)
    if (recorder.state !== 'inactive') recorder.stop()
    mine.send = send
  }
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(samples)
    const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length)
    set({ level: Math.min(1, level * 8) })
    const now = Date.now()
    if (level > SPEECH_LEVEL) { mine.heard = true; quietSince = now }
    if (mine.heard && now - quietSince > SILENCE_MS) finish(true)
    else if (!mine.heard && now - began > GIVE_UP_MS) finish(false)
    else if (now - began > MAX_MS) finish(true)
  }, 80)
  mine.stop = () => finish(mine.heard)
  mine.cancel = () => { mine.cancelled = true; finish(false) }

  recorder.onstop = async () => {
    stream.getTracks().forEach((t) => t.stop())
    context.close()
    session = null
    if (mine.cancelled) return resetVoice()
    if (!mine.send) return set({ phase: 'idle', level: 0, note: 'I didn’t hear anything. Tap the mic and try again.' })
    set({ phase: 'transcribing', level: 0, note: '' })
    try {
      const text = clean(await transcribe(await toSamples(new Blob(chunks))))
      if (!text) return set({ phase: 'idle', note: 'I didn’t catch that. Try again.' })
      set({ transcript: text })
      onWords(text)
    } catch {
      set({ phase: 'idle', note: 'Couldn’t understand that. Try again.' })
    }
  }

  set({ phase: 'listening', transcript: '', note: '', level: 0 })
  recorder.start()
  return true
}

export const stopListening = () => session?.stop?.()
export const cancelListening = () => session?.cancel?.()
export const isListening = () => !!session

// Whisper writes these when it is handed silence or background noise.
const NOISE = /^(you|thank you\.?|thanks for watching\.?|bye\.?|\[.*\]|\(.*\)|\.+|♪.*)$/i
const clean = (text) => {
  const t = text.replace(/\s+/g, ' ').trim()
  return t.length < 2 || NOISE.test(t) ? '' : t
}
