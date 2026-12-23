import { AlertCircle, BookmarkCheck, BookmarkX, Check, Gauge, ListPlus, Pause, Play, Radio, RotateCcw, Save, Shuffle, SkipForward, Timer, Volume2 } from 'lucide-react'
import { Button } from '@/ui'
import { retry, updateMessage } from '../assistantStore'
import { SongResults } from './SongResults'

const CHANGE_ICONS = { sleep: Timer, speed: Gauge, volume: Volume2, shuffle: Shuffle, queue: ListPlus, radio: Radio, skip: SkipForward, pause: Pause, resume: Play, save_playlist: Save }

/** What the assistant changed on the player, each with a way back where there is one. */
function Changes({ message, index }) {
  if (!message.done?.length) return null
  const undo = (at) => {
    message.done[at].undo()
    updateMessage(index, { done: message.done.map((d, i) => (i === at ? { type: d.type, label: d.label, undone: true } : d)) })
  }
  return (
    <ul className="mt-3 max-w-sm divide-y divide-sf-border overflow-hidden rounded-sf-lg border border-sf-border bg-sf-surface-2/60">
      {message.done.map((change, at) => {
        const Icon = CHANGE_ICONS[change.type] || Check
        return (
          <li key={at} className="flex min-h-12 items-center gap-3 px-3">
            <Icon size={16} aria-hidden="true" className="shrink-0 text-sf-accent" />
            <span className={change.undone ? 'min-w-0 flex-1 text-sm text-sf-fg-muted line-through' : 'min-w-0 flex-1 text-sm text-sf-fg'}>{change.label}</span>
            {change.undone && <span className="text-xs text-sf-fg-muted">Undone</span>}
            {change.undo && <Button size="sm" variant="ghost" onClick={() => undo(at)}>Undo</Button>}
          </li>
        )
      })}
    </ul>
  )
}

/** A quiet line for what was saved to or removed from the listener’s preferences. */
function Memory({ message }) {
  const rows = [
    ...(message.remembered || []).map((note) => ({ note, verb: 'Remembered', Icon: BookmarkCheck })),
    ...(message.forgotten || []).map((note) => ({ note, verb: 'Forgot', Icon: BookmarkX })),
  ]
  if (!rows.length) return null
  return (
    <ul className="mt-2.5 flex flex-col gap-1">
      {rows.map(({ note, verb, Icon }) => (
        <li key={verb + note} className="flex items-center gap-1.5 text-xs text-sf-fg-muted">
          <Icon size={12} aria-hidden="true" className="shrink-0" />
          <span className="min-w-0 truncate">{verb}: {note}</span>
        </li>
      ))}
    </ul>
  )
}

/** While the model searches. */
function Thinking() {
  return (
    <li role="status" className="sf-assistant-msg flex items-center gap-2.5">
      <span aria-hidden="true" className="flex gap-1">
        {[0, 150, 300].map((delay) => (
          <span key={delay} className="size-1.5 animate-pulse rounded-full bg-sf-accent motion-reduce:animate-none" style={{ animationDelay: `${delay}ms` }} />
        ))}
      </span>
      <span className="text-sm text-sf-fg-muted">Finding music…</span>
    </li>
  )
}

export function Conversation({ messages, busy, userId }) {
  return (
    <ol className="flex flex-col gap-7 pt-2" aria-live="polite">
      {messages.map((m, i) => (m.role === 'user' ? (
        <li key={i} className="sf-assistant-msg sf-assistant-bubble max-w-[85%] self-end rounded-[1.25rem] rounded-br-md px-4 py-2.5">
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-sf-fg">{m.text}</p>
          {m.about && <p className="mt-1 truncate text-[11px] text-sf-fg-muted">About {m.about.title}</p>}
        </li>
      ) : (
        <li key={i} className="sf-assistant-msg min-w-0">
          {m.error ? (
            <div className="flex flex-col items-start gap-2.5">
              <p className="flex items-start gap-2 whitespace-pre-wrap text-sm leading-relaxed text-sf-fg">
                <AlertCircle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-sf-danger" />
                <span>{m.text}</span>
              </p>
              {i === messages.length - 1 && <Button size="sm" icon={RotateCcw} onClick={retry}>Try again</Button>}
            </div>
          ) : (
            <p className="max-w-[62ch] whitespace-pre-wrap text-[0.9375rem] leading-[1.7] text-sf-fg">{m.text}</p>
          )}
          <Memory message={m} />
          <Changes message={m} index={i} />
          {m.songs && <SongResults message={m} index={i} userId={userId} />}
        </li>
      )))}
      {busy && <Thinking />}
    </ol>
  )
}
