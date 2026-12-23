import { useEffect, useState } from 'react'
import { ArrowUp, Scissors, X } from 'lucide-react'
import { Cover, IconButton, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { openClip } from '../clip'
import { toTrack } from '../track'
import { ask, clearAbout, setPlaying } from '../assistantStore'
import { SONG_QUESTIONS } from './questions'

const MAX_LENGTH = 600

/** The song the next questions are about, with what can be asked of it. */
function AttachedSong({ song, busy }) {
  const track = toTrack(song)
  return (
    <div className="px-3 pt-3">
      <div className="flex items-center gap-2.5">
        <Cover src={track.image} alt="" sizes="32px" className="size-8 shrink-0 !rounded-md" />
        <p className="min-w-0 flex-1 truncate text-xs text-sf-fg-muted">
          <span className="font-semibold text-sf-fg">{track.title}</span> · {track.artist}
        </p>
        <IconButton icon={Scissors} size="sm" label="Make a clip" onClick={() => openClip(song)} />
        <IconButton icon={X} size="sm" label="Stop asking about this song" onClick={clearAbout} />
      </div>
      <div className="sf-assistant-scroll-fade mt-2 flex gap-1.5 overflow-x-auto sf-no-scrollbar">
        {SONG_QUESTIONS.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={busy}
            onClick={() => ask(q.prompt)}
            className={cn('sf-assistant-pill-q shrink-0 rounded-full px-3 disabled:cursor-default disabled:opacity-50', FOCUS_RING)}
          >
            {q.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Docked above the player. Enter sends, Shift+Enter starts a new line. */
export function Composer({ about, busy }) {
  const [draft, setDraft] = useState('')
  const { currentSong } = usePlayer()
  useEffect(() => setPlaying(currentSong), [currentSong])
  const canSend = !busy && !!draft.trim()

  const send = (e) => {
    e.preventDefault()
    if (!canSend) return
    ask(draft)
    setDraft('')
  }

  return (
    <div className="shrink-0 pt-2 pb-1">
      <form onSubmit={send} className="sf-assistant-composer overflow-hidden rounded-[1.5rem]">
        {about && <AttachedSong song={about} busy={busy} />}
        <div className="flex items-end gap-2 py-2 pl-5 pr-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) send(e) }}
            rows={1}
            maxLength={MAX_LENGTH}
            placeholder={about ? 'Ask anything about this song' : 'Ask for songs, a mood or a playlist'}
            aria-label="Message the assistant"
            className="sf-inline-search-input max-h-32 min-h-10 min-w-0 flex-1 resize-none py-2.5 text-sm leading-5 text-sf-fg [field-sizing:content] placeholder:text-sf-fg-muted"
          />
          {draft.length > 480 && (
            <span className="mb-2.5 shrink-0 text-[11px] tabular-nums text-sf-fg-subtle">
              {draft.length}/{MAX_LENGTH}
            </span>
          )}
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send"
            className={cn(
              'sf-assistant-send grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-sf-accent text-white sf-transition hover:scale-[1.04] hover:bg-sf-accent-hover active:scale-[0.96] disabled:cursor-default disabled:bg-sf-surface-3 disabled:text-sf-fg-subtle disabled:hover:scale-100',
              FOCUS_RING,
            )}
          >
            <ArrowUp size={18} strokeWidth={2.25} aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  )
}
