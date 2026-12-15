import { Play, Shuffle } from 'lucide-react'
import { Button, Cover, Skeleton, cn } from '@/ui'

/**
 * Header for album / artist / playlist pages. The artwork itself carries the
 * colour: a faint, blurred wash of it sits behind the header and fades into
 * the page, the way premium players tint a release page.
 */
export function MediaHero({ image, eyebrow, title, meta, round = false, onPlay, onShuffle, disabled, children }) {
  return (
    <header className="relative -mx-4 -mt-6 mb-8 px-4 pb-8 pt-16 md:-mx-8 md:px-8">
      {image && (
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
          {/* backgroundImage is runtime artwork data, so it can't be a class */}
          <div className="absolute inset-0 scale-110 bg-cover bg-center opacity-50 blur-3xl saturate-150" style={{ backgroundImage: `url("${image}")` }} />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-sf-surface-1/20 to-sf-surface-1" />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-sf-surface-1 to-transparent" />
        </div>
      )}
      <div className="relative flex flex-col items-center gap-6 text-center sm:flex-row sm:items-end sm:text-left">
        <Cover src={image} alt={title ? `${title} cover` : ''} round={round} framed className="size-48 shrink-0 shadow-sf-3 md:size-56" />
        <div className="min-w-0 max-w-3xl">
          {eyebrow && <p className="sf-eyebrow">{eyebrow}</p>}
          <h1 className="sf-hero-title mt-2 line-clamp-2 text-sf-fg">{title}</h1>
          {meta && <p className="mt-4 text-sm text-sf-fg-muted">{meta}</p>}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
            <Button variant="primary" size="lg" icon={Play} onClick={onPlay} disabled={disabled}>Play</Button>
            <Button variant="secondary" size="lg" icon={Shuffle} onClick={onShuffle} disabled={disabled}>Shuffle</Button>
            {children}
          </div>
        </div>
      </div>
    </header>
  )
}

export function MediaHeroSkeleton({ round = false }) {
  return (
    <div className="mb-8 flex flex-col items-center gap-6 pt-10 sm:flex-row sm:items-end" aria-busy="true" aria-label="Loading">
      <Skeleton round={round} className={cn('size-48 shrink-0 md:size-56', !round && '!rounded-sf-md')} />
      <div className="w-full max-w-md space-y-3">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-14 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  )
}
