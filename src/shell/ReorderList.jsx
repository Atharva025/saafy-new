import { GripVertical, ChevronUp, ChevronDown } from 'lucide-react'
import { Cover, IconButton, cn } from '@/ui'
import { useDragSort } from '@/ui/touch'

/** Drag the grip (or use the arrows) to change the order of songs. Calls onChange with the new array. */
export default function ReorderList({ songs, onChange }) {
  const move = (a, b) => {
    if (a === b || b < 0 || b >= songs.length) return
    const next = songs.slice()
    next.splice(b, 0, next.splice(a, 1)[0])
    onChange(next)
  }
  const { dragging, row, handle } = useDragSort(songs.length, move)

  return (
    <ul className="flex flex-col" aria-label="Reorder songs">
      {songs.map((s, i) => (
        <li key={s.id} style={row(i)} className={cn('flex items-center gap-2 rounded-sf-md px-2 py-1.5 touch:pl-0', dragging === i && 'bg-sf-surface-3 shadow-sf-3')}>
          <span {...handle(i)} aria-hidden="true" className="grid w-8 shrink-0 cursor-grab place-items-center self-stretch text-sf-fg-subtle active:cursor-grabbing touch:w-11">
            <GripVertical size={18} />
          </span>
          <Cover src={s.image} sizes="48px" alt="" className="size-10 shrink-0 touch:size-12" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-sf-fg">{s.name || s.title}</p>
            <p className="truncate text-xs text-sf-fg-muted">{typeof s.primaryArtists === 'string' ? s.primaryArtists : ''}</p>
          </div>
          <span className="flex shrink-0">
            <IconButton icon={ChevronUp} size="sm" label={`Move ${s.name || s.title} up`} disabled={i === 0} onClick={() => move(i, i - 1)} className="touch:!min-w-9" />
            <IconButton icon={ChevronDown} size="sm" label={`Move ${s.name || s.title} down`} disabled={i === songs.length - 1} onClick={() => move(i, i + 1)} className="touch:!min-w-9" />
          </span>
        </li>
      ))}
    </ul>
  )
}
