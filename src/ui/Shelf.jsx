import { useRef } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from './cn'
import { IconButton } from './IconButton'

/** Titled horizontal scroller (the standard home/browse row). */
export function Shelf({ title, subtitle, action, children, className }) {
  const scroller = useRef(null)
  const scrollBy = (dir) =>
    scroller.current?.scrollBy({ left: dir * scroller.current.clientWidth * 0.82, behavior: 'smooth' })

  return (
    <section className={cn('sf-shelf py-5', className)} aria-label={title}>
      <header className="sf-shelf-head mb-3 flex items-end justify-between gap-4 px-1">
        <div className="min-w-0">
          <h2 className="sf-section-title truncate">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-sf-fg-muted">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {action}
          <div className="sf-control-cluster hidden items-center gap-0.5 rounded-full border border-sf-border bg-sf-surface-2/70 p-0.5 md:inline-flex">
            <IconButton
              icon={ChevronLeft}
              label={`Scroll ${title} left`}
              size="sm"
              onClick={() => scrollBy(-1)}
              className="!size-7"
            />
            <IconButton
              icon={ChevronRight}
              label={`Scroll ${title} right`}
              size="sm"
              onClick={() => scrollBy(1)}
              className="!size-7"
            />
          </div>
        </div>
      </header>
      <div ref={scroller} className="sf-shelf-fade flex snap-x gap-1.5 overflow-x-auto pb-1 sf-no-scrollbar [&>*]:snap-start">
        {children}
      </div>
    </section>
  )
}
