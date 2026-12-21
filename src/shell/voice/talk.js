import { ask } from '../assistantStore'
import { bestSystemVoice, naturalWanted, prepareVoice, speakNatural, speakable, stopNatural } from './speak'
import { cancelListening, isListening, loadModel, resetVoice, setVoice, startListening, stopListening } from './voiceStore'

// Ties the pieces together: music goes quiet while you speak, your words go to the
// assistant, and its answer is read back.

let player = null
export const bindPlayer = (p) => { player = p }

let ducked = null
const duck = () => {
  if (ducked !== null || !player?.currentSong || !player.isPlaying) return
  ducked = { from: player.volume ?? 1, to: Math.round((player.volume ?? 1) * 20) / 100 }
  player.setVolume(ducked.to)
}
/** Puts the volume back, unless a spoken command has changed it in the meantime. */
export const unduck = () => {
  if (ducked && player && Math.abs((player.volume ?? 1) - ducked.to) < 0.011) player.setVolume(ducked.from)
  ducked = null
}

/** "play …" means play what you find; anything else only shows it. */
const PLAY = /^(hey saafy[ ,]*)?(please |can you |could you )?(play|put on|start|shuffle|chala|laga|bajao|lagao)\b/i
let pending = null
export const takePending = () => { const p = pending; pending = null; return p }

const speakWithSystem = (text, done) => {
  const synth = window.speechSynthesis
  if (!synth) return done()
  synth.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  const lang = /[\u0900-\u097F]/.test(text) ? 'hi' : 'en'
  const voice = bestSystemVoice(lang)
  if (voice) { utterance.voice = voice; utterance.lang = voice.lang }
  utterance.onend = utterance.onerror = () => done()
  synth.speak(utterance)
}

/** Natural voice when it is ready and the answer is in English; otherwise the best system voice. */
export function say(raw, done) {
  const text = speakable(raw)
  if (!text) return done?.()
  duck()
  setVoice({ phase: 'speaking' })
  const system = () => speakWithSystem(text, () => done?.())
  if (/[\u0900-\u097F]/.test(text)) return system()
  naturalWanted().then((want) => (want ? speakNatural(text) : false)).then((ok) => (ok ? done?.() : system()))
}
export const stopSaying = () => { stopNatural(); window.speechSynthesis?.cancel() }

// What was heard is shown for a moment so a wrong word can be fixed; it sends itself unless you touch it.
export const CONFIRM_MS = 2200
let confirmTimer = null
const clearConfirm = () => { clearTimeout(confirmTimer); confirmTimer = null }

/** Sends the words to the assistant. */
export function submitWords(text) {
  clearConfirm()
  const words = String(text || '').replace(/\s+/g, ' ').trim()
  if (!words) return hangUp()
  pending = { text: words, play: PLAY.test(words), at: Date.now() }
  setVoice({ phase: 'thinking', transcript: words, held: false })
  ask(words, { voice: true })
}

/** Called when you start editing: stops the automatic send. */
export const holdWords = () => { clearConfirm(); setVoice({ held: true }) }

/** Mic tap or key: start, or finish what you are saying. */
export function talk() {
  if (isListening()) return stopListening()
  clearConfirm()
  stopSaying()
  unduck()
  resetVoice()
  duck()
  prepareVoice()
  loadModel().catch(() => setVoice({ phase: 'idle', note: 'Couldn’t load the speech model. Check your connection.' }))
  startListening((text) => {
    unduck()
    setVoice({ phase: 'confirm', transcript: text, held: false })
    confirmTimer = setTimeout(() => submitWords(text), CONFIRM_MS)
  }).then((ok) => { if (!ok) unduck() })
}

export function hangUp() {
  clearConfirm()
  cancelListening()
  stopSaying()
  unduck()
  pending = null
  resetVoice()
}
