// Reads the assistant's answer aloud. Kokoro (on this device) when it has loaded, otherwise the
// best voice the system has. The first answer after install may therefore use the system voice.

let worker = null
let ready = false
let failed = false
let readyWaiters = []
let percent = 0
let ctx = null
let nextAt = 0
let sources = []
let job = 0
let finish = null

// The natural voice needs a graphics chip to answer quickly. Without one it is off unless switched on.
let gpu = null
export const hasGpu = async () => (gpu ??= !!(navigator.gpu && (await navigator.gpu.requestAdapter().catch(() => null))))
export const savedNatural = () => { try { return localStorage.getItem('saafy_voice_natural') } catch { return null } }
export const rememberNatural = (on) => { try { localStorage.setItem('saafy_voice_natural', on ? 'on' : 'off') } catch { /* private mode */ } }
export const naturalWanted = async () => (savedNatural() ? savedNatural() === 'on' : hasGpu())

const open = () => {
  if (worker || failed) return worker
  worker = new Worker(new URL('./tts.worker.js', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }) => {
    if (data.type === 'progress') percent = data.percent
    else if (data.type === 'ready') { ready = true; readyWaiters.forEach((r) => r(true)); readyWaiters = [] }
    else if (data.type === 'chunk' && data.id === job) play(data)
    else if (data.type === 'error') {
      if (!ready) { failed = true; readyWaiters.forEach((r) => r(false)); readyWaiters = []; worker?.terminate(); worker = null }
      if (data.id === job) { const f = finish; finish = null; f?.(false) }
    }
  }
  worker.onerror = () => { failed = true; readyWaiters.forEach((r) => r(false)); readyWaiters = []; worker = null }
  worker.postMessage({ type: 'load' })
  return worker
}

/** Starts the download in the background, the first time voice mode is used. */
export const prepareVoice = async () => { if (await naturalWanted()) open() }
export const voiceReady = () => ready
export const voiceProgress = () => percent

function play({ samples, rate, last }) {
  ctx ||= new AudioContext()
  ctx.resume()
  const buffer = ctx.createBuffer(1, samples.length, rate)
  buffer.copyToChannel(samples, 0)
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.connect(ctx.destination)
  nextAt = Math.max(ctx.currentTime + 0.03, nextAt)
  source.start(nextAt)
  nextAt += buffer.duration
  sources.push(source)
  source.onended = () => {
    sources = sources.filter((s) => s !== source)
    if (last && !sources.length) { const f = finish; finish = null; f?.(true) }
  }
}

export function stopNatural() {
  job = 0
  worker?.postMessage({ type: 'stop' })
  sources.forEach((s) => { s.onended = null; try { s.stop() } catch { /* already over */ } })
  sources = []
  nextAt = 0
  finish = null
}

/** Resolves true when it was read aloud, false when this voice can't (yet) be used. */
export function speakNatural(text, onStart) {
  if (!ready || !worker) return Promise.resolve(false)
  stopNatural()
  job += 1
  nextAt = 0
  return new Promise((resolve) => {
    finish = resolve
    const started = job
    let announced = false
    const watch = setInterval(() => {
      if (!announced && sources.length) { announced = true; onStart?.() }
      if (job !== started) clearInterval(watch)
    }, 60)
    const done = finish
    finish = (ok) => { clearInterval(watch); done(ok) }
    worker.postMessage({ type: 'speak', id: job, text })
  })
}

/** What is worth saying aloud: no markdown, quotes or symbols read out as words. */
export const speakable = (text) =>
  String(text || '').replace(/[*_`#>~]/g, '').replace(/[“”"]/g, '').replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim()

/** The least robotic system voice: online and "natural" ones first. */
export function bestSystemVoice(lang) {
  const voices = (window.speechSynthesis?.getVoices() || []).filter((v) => v.lang.toLowerCase().startsWith(lang))
  const score = (v) => (/natural|neural|online/i.test(v.name) ? 3 : 0) + (/google/i.test(v.name) ? 2 : 0) + (v.localService ? 0 : 1) + (/india|in$/i.test(v.lang + v.name) ? 0.5 : 0)
  return voices.sort((a, b) => score(b) - score(a))[0]
}
