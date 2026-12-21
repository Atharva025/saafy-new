import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Mic, Play, X } from 'lucide-react'
import { Button, IconButton, cn } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useAssistant } from '../assistantStore'
import { toTrack } from '../track'
import { bindPlayer, CONFIRM_MS, hangUp, holdWords, say, submitWords, takePending, talk, unduck } from './talk'
import { resetVoice, setNatural, setVoice, setVoiceLanguage, useVoice, VOICE_LANGUAGES } from './voiceStore'

const HOLD_MS = 450

const STATUS = {
  listening: 'Listening…',
  transcribing: 'Working out what you said…',
  thinking: 'Thinking…',
}

/** The strip above the player while you talk to the assistant. Mounted once in the shell. */
export function VoiceAssistant() {
  const player = usePlayer()
  bindPlayer(player)
  const voice = useVoice()
  const { messages, busy } = useAssistant()
  const [result, setResult] = useState(null)
  const hideTimer = useRef(null)
  const [draft, setDraft] = useState('')
  useEffect(() => { if (voice.phase === 'confirm') setDraft(voice.transcript) }, [voice.phase, voice.transcript])

  // Hold V to talk and let go to send; tap it to talk until you stop.
  useEffect(() => {
    let downAt = 0
    const typing = (el) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(el?.tagName) || el?.isContentEditable
    const down = (e) => {
      if (e.key.toLowerCase() !== 'v' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return
      if (document.querySelector('[role="dialog"][aria-modal="true"]:not(.sf-queue-drawer)')) return
      e.preventDefault()
      downAt = Date.now()
      talk()
    }
    const up = (e) => {
      if (e.key.toLowerCase() !== 'v' || !downAt) return
      const held = Date.now() - downAt
      downAt = 0
      if (held > HOLD_MS) talk() // second call finishes the recording
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])

  // The answer arrives: read it out, and play the songs when you said "play".
  useEffect(() => {
    if (voice.phase !== 'thinking' || busy) return
    const last = messages.at(-1)
    if (last?.role !== 'assistant') return
    const request = takePending()
    if (!request) return
    const songs = !last.error && !last.isDraft ? last.songs || [] : []
    if (request.play && songs.length) player.playSong(songs[0], songs)
    setResult({ text: last.text, songs, played: request.play && songs.length > 0, draft: !!last.isDraft, error: !!last.error })
    if (last.error) { resetVoice(); setVoice({ note: last.text }); return }
    say(last.text, () => { unduck(); setVoice({ phase: 'idle' }) })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, messages, voice.phase])

  // Tidy away a while after everything has been said.
  useEffect(() => {
    clearTimeout(hideTimer.current)
    if (voice.phase === 'idle' && (result || voice.note)) {
      hideTimer.current = setTimeout(() => { setResult(null); resetVoice() }, 14000)
    }
    return () => clearTimeout(hideTimer.current)
  }, [voice.phase, voice.note, result])

  const active = voice.phase !== 'idle'
  if (!active && !result && !voice.note) return null

  const first = result?.songs[0] && toTrack(result.songs[0])
  const status = STATUS[voice.phase]
  const loadingModel = voice.phase === 'transcribing' && voice.percent > 0 && voice.percent < 100

  return (
    <section
      aria-label="Voice assistant"
      aria-live="polite"
      className="sf-voice sf-elevated fixed left-1/2 z-[70] flex w-[min(40rem,calc(100vw-1.5rem))] -translate-x-1/2 items-center gap-3 rounded-[1.5rem] border border-sf-border px-3.5 py-3 shadow-sf-3"
      style={{ bottom: 'calc(var(--sf-player-h) + var(--sf-mobile-nav-h, 0px) + var(--sf-player-gap) * 2 + 14px)' }}
    >
      <button
        type="button"
        onClick={talk}
        aria-label={voice.phase === 'listening' ? 'Done talking' : 'Talk'}
        className="sf-voice-orb relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-white"
        data-phase={voice.phase}
        style={{ '--level': voice.level }}
      >
        <Mic size={18} aria-hidden="true" />
      </button>

      <div className="min-w-0 flex-1">
        {voice.phase === 'confirm' ? (
          <form onSubmit={(e) => { e.preventDefault(); submitWords(draft) }} className="relative">
            <label className="sr-only" htmlFor="voice-words">What I heard. Edit it if it is wrong.</label>
            <div className="flex items-center gap-2">
              <input
                id="voice-words"
                value={draft}
                onFocus={holdWords}
                onPointerDown={holdWords}
                onChange={(e) => { holdWords(); setDraft(e.target.value) }}
                onKeyDown={(e) => { if (e.key === 'Escape') hangUp() }}
                maxLength={300}
                className="sf-inline-search-input h-9 min-w-0 flex-1 rounded-sf-md border border-sf-border bg-sf-surface-2/70 px-3 text-sm text-sf-fg"
              />
              <Button type="submit" size="sm" variant="primary">Send</Button>
            </div>
            <p className="mt-1 text-[11px] text-sf-fg-subtle">{voice.held ? 'Fix any wrong word, then send.' : 'Sending in a moment. Tap the text to fix it.'}</p>
            {!voice.held && <span aria-hidden="true" className="sf-voice-countdown absolute -bottom-1 left-0 h-0.5 rounded-full bg-sf-accent" style={{ animationDuration: `${CONFIRM_MS}ms` }} />}
          </form>
        ) : (
          voice.transcript && <p className="truncate text-xs text-sf-fg-muted">“{voice.transcript}”</p>
        )}
        {voice.phase !== 'confirm' && <p className={cn('text-sm leading-snug text-sf-fg', status && 'font-medium')}>
          {loadingModel
            ? `Getting the speech model… ${voice.percent}% (one time only)`
            : status || (voice.note || result?.text) || 'Tap the mic and ask for music.'}
        </p>}
        {result && !active && result.songs.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {!result.played && (
              <Button size="sm" variant="primary" icon={Play} onClick={() => player.playSong(result.songs[0], result.songs)}>
                Play {result.songs.length} {result.songs.length === 1 ? 'song' : 'songs'}
              </Button>
            )}
            {first && <span className="truncate text-xs text-sf-fg-muted">{result.played ? 'Playing ' : 'Starts with '}{first.title}</span>}
          </div>
        )}
        {result?.draft && !active && (
          <Link to="/assistant" className="mt-1.5 inline-block text-xs font-semibold text-sf-accent hover:underline">Open the draft playlist</Link>
        )}
      </div>

      <button
        type="button"
        aria-pressed={voice.natural}
        onClick={() => setNatural(!voice.natural)}
        title={voice.natural ? 'Natural voice. Tap to use the plain system voice.' : 'System voice. Tap for the natural voice (downloads once, slower without a graphics chip).'}
        className={cn('h-8 shrink-0 cursor-pointer rounded-full border px-2.5 text-xs font-semibold', voice.natural ? 'border-sf-accent/40 bg-sf-accent-soft text-sf-accent' : 'border-sf-border bg-sf-surface-2/70 text-sf-fg-muted hover:text-sf-fg')}
      >
        Natural
      </button>
      <button
        type="button"
        disabled={voice.phase === 'transcribing'}
        onClick={() => setVoiceLanguage(VOICE_LANGUAGES[(VOICE_LANGUAGES.findIndex((l) => l.id === voice.language) + 1) % VOICE_LANGUAGES.length].id)}
        title={`You are speaking ${VOICE_LANGUAGES.find((l) => l.id === voice.language)?.label}. Tap to change.`}
        aria-label={`Speaking ${VOICE_LANGUAGES.find((l) => l.id === voice.language)?.label}. Change language`}
        className="h-8 min-w-9 shrink-0 cursor-pointer rounded-full border border-sf-border bg-sf-surface-2/70 px-2.5 text-xs font-semibold text-sf-fg-muted hover:text-sf-fg disabled:opacity-50"
      >
        {VOICE_LANGUAGES.find((l) => l.id === voice.language)?.short}
      </button>
      <IconButton icon={X} size="sm" label="Close voice assistant" onClick={() => { hangUp(); setResult(null) }} />
    </section>
  )
}
