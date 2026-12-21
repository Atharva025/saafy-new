import { AlertCircle, BookmarkCheck, BookmarkX, Check, Disc3, RotateCcw, Sparkles, Undo2 } from 'lucide-react'
import { Button, Skeleton, Surface, cn } from '@/ui'
import { retry, updateMessage } from '../assistantStore'
import { SongResults } from './SongResults'

/** What the assistant changed on the player, each with a way back where there is one. */
function Changes({ message, index }) {
  if (!message.done?.length) return null
  const undo = (at) => {
    message.done[at].undo()
    updateMessage(index, { done: message.done.map((d, i) => (i === at ? { label: `${d.label} (undone)` } : d)) })
  }
  return (
    <ul className="mt-2.5 flex flex-col items-start gap-1.5">
      {message.done.map((change, at) => (
        <li key={at} className="flex items-center gap-2 rounded-full border border-sf-border bg-sf-surface-2/80 py-1 pl-3 pr-1.5 text-xs text-sf-fg">
          <Check size={13} aria-hidden="true" className="shrink-0 text-sf-accent" />
          <span className="py-1">{change.label}</span>
          {change.undo && <Button size="sm" variant="ghost" icon={Undo2} className="!h-6 !px-2" onClick={() => undo(at)}>Undo</Button>}
        </li>
      ))}
    </ul>
  )
}

const Mark = ({ busy = false }) => (
  <span
    aria-hidden="true"
    className={cn(
      'sf-assistant-mark mt-0.5 grid size-8 shrink-0 place-items-center rounded-full sf-transition',
      busy && 'sf-assistant-mark--busy',
    )}
  >
    <Sparkles size={15} className={cn(busy && 'animate-pulse motion-reduce:animate-none')} />
  </span>
)

/** While the model searches: shaped like the answer that is coming. */
function Thinking() {
  return (
    <li role="status" className="sf-assistant-msg flex gap-3">
      <Mark busy />
      <div className="min-w-0 flex-1 pt-1">
        <p className="sf-assistant-thinking-text inline-block text-sm font-medium">Searching the catalogue…</p>
        <Surface level={1} className="sf-list-panel mt-3 overflow-hidden">
          <div aria-hidden="true" className="flex items-center justify-between border-b border-sf-border px-4 py-2.5">
            <Skeleton className="h-3 w-24" />
            <div className="flex gap-1.5">
              <Skeleton className="h-7 w-20 !rounded-full" />
              <Skeleton className="h-7 w-16 !rounded-full" />
            </div>
          </div>
          <div aria-hidden="true" className="flex flex-col gap-1 p-1.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3 px-2 py-2 sm:px-3">
                <Skeleton className="h-3 w-4 shrink-0" />
                <Skeleton className="size-10 shrink-0 !rounded-sf-md" />
                <div className="min-w-0 flex-1">
                  <Skeleton className="h-3.5 w-2/5" />
                  <Skeleton className="mt-2 h-2.5 w-1/4" />
                </div>
                <Skeleton className="h-3 w-8 shrink-0 max-[400px]:hidden" />
              </div>
            ))}
          </div>
        </Surface>
      </div>
    </li>
  )
}

export function Conversation({ messages, busy, userId }) {
  return (
    <ol className="flex flex-col gap-6 sm:gap-7" aria-live="polite">
      {messages.map((m, i) => (m.role === 'user' ? (
        <li key={i} className="sf-assistant-msg sf-assistant-bubble max-w-[85%] self-end rounded-sf-xl rounded-br-md px-4 py-2.5 sm:max-w-[78%]">
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-sf-fg">{m.text}</p>
          {m.about && (
            <p className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-full border border-sf-border bg-sf-surface-2/80 px-2.5 py-0.5 text-[11px] font-medium text-sf-fg-muted">
              <Disc3 size={11} aria-hidden="true" className="shrink-0 text-sf-accent" />
              <span className="truncate">About {m.about.title}</span>
            </p>
          )}
        </li>
      ) : (
        <li key={i} className="sf-assistant-msg flex gap-3">
          <Mark />
          <div className="min-w-0 flex-1">
            {m.error ? (
              <div className="sf-alert sf-alert--danger mt-0.5 inline-flex max-w-full flex-col items-start gap-2.5 px-3.5 py-2.5">
                <p className="flex items-start gap-2 whitespace-pre-wrap text-sm leading-relaxed text-sf-fg">
                  <AlertCircle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-sf-danger" />
                  <span>{m.text}</span>
                </p>
                {i === messages.length - 1 && (
                  <Button size="sm" icon={RotateCcw} onClick={retry}>Try again</Button>
                )}
              </div>
            ) : (
              <p className="max-w-[65ch] whitespace-pre-wrap pt-1 text-sm leading-[1.65] text-sf-fg">{m.text}</p>
            )}
            {((m.remembered?.length > 0) || (m.forgotten?.length > 0)) && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {(m.remembered || []).map((n) => (
                  <span key={`r:${n}`} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-sf-border bg-sf-surface-2/80 px-2.5 py-1 text-xs text-sf-fg-muted shadow-[var(--sf-inset-highlight)]">
                    <BookmarkCheck size={12} aria-hidden="true" className="shrink-0 text-sf-accent" />
                    <span className="truncate"><span className="font-semibold text-sf-fg">Remembered:</span> {n}</span>
                  </span>
                ))}
                {(m.forgotten || []).map((n) => (
                  <span key={`f:${n}`} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-sf-border bg-sf-surface-2/70 px-2.5 py-1 text-xs text-sf-fg-muted">
                    <BookmarkX size={12} aria-hidden="true" className="shrink-0 text-sf-fg-subtle" />
                    <span className="truncate"><span className="font-semibold text-sf-fg">Forgot:</span> {n}</span>
                  </span>
                ))}
              </div>
            )}
            <Changes message={m} index={i} />
            {m.songs && <SongResults message={m} index={i} userId={userId} />}
          </div>
        </li>
      )))}
      {busy && <Thinking />}
    </ol>
  )
}
