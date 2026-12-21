import { pipeline, env } from '@huggingface/transformers'

// Speech-to-text that runs on this device: open-source Whisper, downloaded once and cached.
env.allowLocalModels = false

// Bigger is more accurate with accents and Hindi, but only quick on a graphics chip, so without one
// the smaller size is used. English has its own models, which beat the multilingual ones of the same size.
const MODELS = {
  gpu: { en: 'Xenova/whisper-small.en', multi: 'Xenova/whisper-small' },
  cpu: { en: 'Xenova/whisper-base.en', multi: 'Xenova/whisper-base' },
}
const LANGUAGES = { hi: 'hindi', mr: 'marathi' }

let gpu = null
const recognizers = new Map() // which model, loaded once and kept
const report = (p) => { if (p.status === 'progress') self.postMessage({ type: 'progress', percent: Math.round(p.progress || 0) }) }

const hasGpu = async () => (gpu ??= !!(self.navigator?.gpu && (await self.navigator.gpu.requestAdapter().catch(() => null))))

async function open(kind) {
  if (await hasGpu()) {
    try {
      const run = await pipeline('automatic-speech-recognition', MODELS.gpu[kind], { device: 'webgpu', dtype: { encoder_model: 'fp32', decoder_model_merged: 'q4' }, progress_callback: report })
      self.postMessage({ type: 'model', name: MODELS.gpu[kind].split('/')[1], device: 'webgpu' })
      return { run, careful: true }
    } catch { /* fall back to the smaller model */ }
  }
  const run = await pipeline('automatic-speech-recognition', MODELS.cpu[kind], { device: 'wasm', dtype: 'q8', progress_callback: report })
  self.postMessage({ type: 'model', name: MODELS.cpu[kind].split('/')[1], device: 'wasm' })
  return { run, careful: false }
}

const load = (kind) => {
  if (!recognizers.has(kind)) recognizers.set(kind, open(kind).catch((err) => { recognizers.delete(kind); throw err }))
  return recognizers.get(kind)
}

self.onmessage = async ({ data }) => {
  const kind = data.language && data.language !== 'en' ? 'multi' : 'en'
  try {
    const { run, careful } = await load(kind)
    if (data.type === 'load') return self.postMessage({ type: 'ready' })
    // English-only models take no language; the others cannot guess it and would assume English.
    const options = { chunk_length_s: 30, num_beams: careful ? 3 : 1, ...(kind === 'multi' && { task: 'transcribe', language: LANGUAGES[data.language] }) }
    const out = await run(data.audio, options)
    self.postMessage({ type: 'text', id: data.id, text: String(out.text || '').trim() })
  } catch (err) {
    self.postMessage({ type: 'error', id: data.id, message: String(err?.message || err) })
  }
}
