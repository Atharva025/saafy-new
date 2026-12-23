import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X, GripVertical, ArrowUp, ArrowDown, Trash2, ListMusic } from 'lucide-react'
import { IconButton, Button, Cover, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useEscapeLayer } from '@/ui/useEscapeLayer'
import { useDragSort, useIsPhone, useSwipeDown } from '@/ui/touch'
import { toTrack } from './track'

const fmt = (s) => {
  if (!Number.isFinite(s) || s <= 0) return '0:00'
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}
const total = (min) => (min >= 60 ? `${Math.floor(min / 60)} hr ${min % 60} min` : `${min} min`)

/**
 * The play queue: now playing + next up, drag the grip (or use the arrows) to reorder, remove, clear.
 * A side drawer clear of the floating player; on phones, a sheet that pulls down to close.
 */
export default function QueueDrawer({ isOpen, onClose }) {
  const { queue, currentSong, isPlaying, playSong, removeFromQueue, reorderQueue, clearQueue } = usePlayer()
  const list = Array.isArray(queue) ? queue : []
  const panel = useRef(null)
  useEscapeLayer(isOpen, onClose)
  const phone = useIsPhone()
  const { style: grabStyle, ...grab } = useSwipeDown(onClose, panel)
  const move = (from, to) => { if (to >= 0 && to < list.length && from !== to) reorderQueue(from, to) }
  const { dragging, row, handle } = useDragSort(list.length, move)

  useEffect(() => {
    if (!isOpen) return undefined
    const prev = document.activeElement
    panel.current?.querySelector('[aria-label="Close queue"]')?.focus()
    return () => { prev?.focus?.() }
  }, [isOpen, onClose])

  if (!isOpen) return null

  const now = currentSong ? toTrack(currentSong) : null
  const minutes = Math.round((list.reduce((n, s) => n + (Number(s.duration) || 0), 0) + (now?.duration || 0)) / 60)

  return createPortal(
    <div className="sf-app fixed inset-0 z-[1040]">
      <div className="absolute inset-0 bg-sf-overlay/50 backdrop-blur-sm md:bg-transparent md:backdrop-blur-none land:bg-transparent land:backdrop-blur-none" onClick={onClose} aria-hidden="true" />
      <aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Queue"
        className="sf-queue-drawer sf-glass-strong sf-dialog absolute right-3 top-3 bottom-[calc(var(--sf-player-h)+var(--sf-player-gap)*2)] flex w-[400px] flex-col overflow-hidden rounded-sf-xl text-sf-fg animate-[sf-rise_var(--sf-dur-3)_var(--sf-ease)] phone:inset-x-0 phone:bottom-0 phone:top-auto phone:h-[88dvh] phone:w-auto phone:!rounded-b-none phone:animate-[sf-sheet-in_280ms_var(--sf-ease)]"
      >
        <header {...(phone ? grab : {})} style={phone ? grabStyle : undefined} className="sf-queue-header relative flex items-center justify-between gap-3 border-b border-sf-border px-5 pb-3 pt-5 phone:pb-2 phone:pr-2">
          <span aria-hidden="true" className="absolute left-1/2 top-2 hidden h-1 w-9 -translate-x-1/2 rounded-full bg-sf-fg/25 phone:block" />
          <div>
            <h2 className="sf-section-title !text-2xl">Queue</h2>
            <p className="text-xs text-sf-fg-muted">{list.length + (now ? 1 : 0)} songs · {total(minutes)}</p>
          </div>
          <div className="flex items-center gap-1">
            {list.length > 0 && <Button variant="ghost" size="sm" icon={Trash2} onClick={clearQueue}>Clear</Button>}
            <IconButton icon={X} label="Close queue" size="sm" onClick={onClose} />
          </div>
        </header>

        <div className="sf-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] phone:px-2">
          {now && (
            <section aria-label="Now playing" className="mb-4">
              <p className="px-2 pb-2 sf-eyebrow">Now playing</p>
              <div className="sf-queue-now relative flex items-center gap-3 overflow-hidden rounded-sf-lg p-2.5">
                <Cover src={now.image} framed className="size-14 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-sf-fg">{now.title}</p>
                  <p className="truncate text-xs text-sf-fg-muted">{now.artist}</p>
                </div>
                <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide', isPlaying ? 'bg-sf-accent-soft text-sf-accent' : 'bg-sf-surface-3 text-sf-fg-muted')}>
                  {isPlaying ? 'Playing' : 'Paused'}
                </span>
              </div>
            </section>
          )}

          <section aria-label="Next up">
            <p className="px-2 pb-2 sf-eyebrow">Next up</p>
            {list.length === 0 ? (
              <div className="sf-empty-state flex flex-col items-center gap-2 rounded-sf-lg border border-dashed border-sf-border px-6 py-10 text-center">
                <ListMusic size={26} className="text-sf-fg-subtle" aria-hidden="true" />
                <p className="text-sm text-sf-fg-muted">Nothing queued. Add songs from any list to play them next.</p>
              </div>
            ) : (
              <ol className="sf-queue-list space-y-0.5">
                {list.map((s, i) => {
                  const t = toTrack(s)
                  return (
                    <li
                      key={`${s.id}-${i}`}
                      style={row(i)}
                      className={cn('sf-queue-item group flex items-center gap-2 rounded-sf-md p-1.5 pr-2 touch:gap-0 touch:py-1 touch:pr-0', dragging === i && 'bg-sf-surface-3 shadow-sf-3')}
                    >
                      <button
                        type="button"
                        onClick={() => playSong(s, list.slice(i))}
                        aria-label={`Play ${t.title} now`}
                        className={cn('flex min-w-0 flex-1 items-center gap-3 rounded-sf-sm text-left cursor-pointer', FOCUS_RING)}
                      >
                        <Cover src={t.image} framed className="size-11 shrink-0 !rounded-sf-sm touch:size-12" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-sf-fg">{t.title}</span>
                          <span className="block truncate text-xs text-sf-fg-muted">{t.artist}</span>
                        </span>
                      </button>
                      <span className="ml-auto text-xs tabular-nums text-sf-fg-subtle group-hover:hidden group-focus-within:hidden touch:hidden">{fmt(t.duration)}</span>
                      <span className="hidden items-center group-hover:flex group-focus-within:flex touch:flex">
                        <IconButton icon={ArrowUp} size="sm" label={`Move ${t.title} up`} onClick={() => move(i, i - 1)} disabled={i === 0} className="!size-7 touch:hidden" />
                        <IconButton icon={ArrowDown} size="sm" label={`Move ${t.title} down`} onClick={() => move(i, i + 1)} disabled={i === list.length - 1} className="!size-7 touch:hidden" />
                        <IconButton icon={X} size="sm" label={`Remove ${t.title} from queue`} onClick={() => removeFromQueue(i)} className="!size-7" />
                      </span>
                      <span {...handle(i)} aria-hidden="true" className="grid h-11 w-6 shrink-0 cursor-grab place-items-center text-sf-fg-subtle active:cursor-grabbing touch:w-11">
                        <GripVertical size={18} />
                      </span>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </div>
      </aside>
    </div>,
    document.body,
  )
}
