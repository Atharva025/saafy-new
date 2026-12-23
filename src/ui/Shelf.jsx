import { Children, useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from './cn'
import { IconButton } from './IconButton'

/**
 * Titled horizontal scroller (the standard home/browse row).
 * The scroller is pulled out by the cards' own padding so artwork lines up with the title;
 * on phones it runs to the screen edges. Arrows and the fade only show when there is more to see.
 */
export function Shelf({ title, subtitle, action, toolbar, children, className }) {
  const scroller = useRef(null)
  const [edge, setEdge] = useState({ start: true, end: true })
  const count = Children.count(children)

  const measure = useCallback(() => {
    const el = scroller.current
    if (!el) return
    const start = el.scrollLeft <= 4
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4
    setEdge((prev) => (prev.start === start && prev.end === end ? prev : { start, end }))
  }, [])

  useEffect(() => {
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(scroller.current)
    return () => observer.disconnect()
  }, [measure, count])

  const scrollBy = (dir) =>
    scroller.current?.scrollBy({ left: dir * scroller.current.clientWidth * 0.82, behavior: 'smooth' })

  return (
    <section className={cn('sf-shelf py-5', className)} aria-label={title}>
      <header className="sf-shelf-head mb-2 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="sf-section-title truncate">{title}</h2>
          {subtitle && <p className="mt-0.5 truncate text-[13px] text-sf-fg-muted">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {action}
          {!(edge.start && edge.end) && (
            <div className="hidden items-center gap-1 md:inline-flex touch:!hidden">
              <IconButton icon={ChevronLeft} label={`Scroll ${title} left`} size="sm" onClick={() => scrollBy(-1)} disabled={edge.start} />
              <IconButton icon={ChevronRight} label={`Scroll ${title} right`} size="sm" onClick={() => scrollBy(1)} disabled={edge.end} />
            </div>
          )}
        </div>
      </header>
      {toolbar && <div className="mb-2">{toolbar}</div>}
      <div
        ref={scroller}
        onScroll={measure}
        className={cn(
          '-mx-4 flex snap-x scroll-px-1.5 gap-1 overflow-x-auto px-1.5 py-1 sf-no-scrollbar md:-mx-2.5 md:scroll-px-0 md:px-0 [&>*]:snap-start',
          !edge.end && 'sf-shelf-fade',
        )}
      >
        {children}
      </div>
    </section>
  )
}
