import { KokoroTTS } from 'kokoro-js'

// A natural voice that runs on this device: open-source Kokoro, downloaded once and cached.
const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX'
let voice = null

const report = (p) => { if (p.status === 'progress') self.postMessage({ type: 'progress', percent: Math.round(p.progress || 0) }) }

async function open() {
  const hasGpu = !!(self.navigator?.gpu && (await self.navigator.gpu.requestAdapter().catch(() => null)))
  try {
    return await KokoroTTS.from_pretrained(MODEL, { dtype: hasGpu ? 'fp32' : 'q8', device: hasGpu ? 'webgpu' : 'wasm', progress_callback: report })
  } catch (err) {
    if (!hasGpu) throw err
    return KokoroTTS.from_pretrained(MODEL, { dtype: 'q8', device: 'wasm', progress_callback: report })
  }
}
const load = () => (voice ||= open())

/** A sentence at a time, so the first one is heard while the rest are still being made. */
const sentences = (text) => (text.match(/[^.!?।]+[.!?।]*/g) || [text]).map((s) => s.trim()).filter(Boolean)

self.onmessage = async ({ data }) => {
  try {
    const tts = await load()
    if (data.type === 'load') return self.postMessage({ type: 'ready' })
    const parts = sentences(data.text)
    for (let i = 0; i < parts.length; i += 1) {
      if (data.id !== latest) return
      const { audio, sampling_rate: rate } = await tts.generate(parts[i], { voice: 'af_heart', speed: 1.02 })
      self.postMessage({ type: 'chunk', id: data.id, samples: audio, rate, last: i === parts.length - 1 }, [audio.buffer])
    }
  } catch (err) {
    voice = null
    self.postMessage({ type: 'error', id: data.id, message: String(err?.message || err) })
  }
}

// Only the latest request is spoken; an interrupted one stops being made.
let latest = 0
const original = self.onmessage
self.onmessage = (event) => {
  if (event.data.type === 'speak') latest = event.data.id
  if (event.data.type === 'stop') { latest = 0; return }
  original(event)
}
