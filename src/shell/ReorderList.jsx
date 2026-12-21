import { useRef, useState } from 'react'
import { GripVertical, ChevronUp, ChevronDown } from 'lucide-react'
import { Cover, IconButton, cn } from '@/ui'

/** Drag (or use the arrows) to change the order of songs. Calls onChange with the new array. */
export default function ReorderList({ songs, onChange }) {
  const [over, setOver] = useState(null)
  const from = useRef(null)

  const move = (a, b) => {
    if (a === b || b < 0 || b >= songs.length) return
    const next = songs.slice()
    next.splice(b, 0, next.splice(a, 1)[0])
    onChange(next)
  }

  return (
    <ul className="flex flex-col" aria-label="Reorder songs">
      {songs.map((s, i) => (
        <li
          key={s.id}
          draggable
          onDragStart={(e) => { from.current = i; e.dataTransfer.effectAllowed = 'move' }}
          onDragOver={(e) => { e.preventDefault(); setOver(i) }}
          onDragEnd={() => { from.current = null; setOver(null) }}
          onDrop={(e) => { e.preventDefault(); if (from.current != null) move(from.current, i); from.current = null; setOver(null) }}
          className={cn('flex items-center gap-2 rounded-sf-md px-2 py-1.5', over === i && 'bg-sf-surface-3 ring-1 ring-sf-accent')}
        >
          <GripVertical size={18} aria-hidden="true" className="shrink-0 cursor-grab text-sf-fg-subtle" />
          <Cover src={s.image} sizes="40px" alt="" className="size-10 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-sf-fg">{s.name || s.title}</p>
            <p className="truncate text-xs text-sf-fg-muted">{typeof s.primaryArtists === 'string' ? s.primaryArtists : ''}</p>
          </div>
          <IconButton icon={ChevronUp} size="sm" label={`Move ${s.name || s.title} up`} disabled={i === 0} onClick={() => move(i, i - 1)} />
          <IconButton icon={ChevronDown} size="sm" label={`Move ${s.name || s.title} down`} disabled={i === songs.length - 1} onClick={() => move(i, i + 1)} />
        </li>
      ))}
    </ul>
  )
}
