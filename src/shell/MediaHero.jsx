import { Play, Shuffle } from 'lucide-react'
import { Button, Cover, Skeleton, cn } from '@/ui'

/**
 * Header for album / artist / playlist pages. The artwork itself carries the
 * colour: a faint, blurred wash of it sits behind the header and fades into
 * the page, the way premium players tint a release page.
 */
export function MediaHero({ image, eyebrow, title, meta, description, round = false, onPlay, onShuffle, disabled, children }) {
  return (
    <header className="sf-hero-bg relative -mx-4 -mt-6 mb-10 px-4 pb-10 pt-14 md:-mx-8 md:px-8 md:pt-16">
      {image && (
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_35%,transparent)]">
          {/* backgroundImage is runtime artwork data, so it can't be a class */}
          <div className="sf-wash absolute inset-0 scale-110 bg-cover bg-center opacity-50 blur-3xl saturate-150" style={{ backgroundImage: `url("${image}")` }} />
                  </div>
      )}
      <div className="relative flex flex-col items-center gap-6 text-center sm:flex-row sm:items-end sm:text-left">
        <div className="sf-hero-cover shrink-0">
          <Cover src={image} priority sizes="224px" alt={title ? `${title} cover` : ''} round={round} framed className="size-48 shadow-sf-3 md:size-56" />
        </div>
        <div className="min-w-0 max-w-3xl">
          {eyebrow && <p className="sf-eyebrow">{eyebrow}</p>}
          <h1 className="sf-hero-title mt-2 line-clamp-2 text-sf-fg">{title}</h1>
          {description && <p className="mt-3 line-clamp-3 max-w-xl text-sm text-sf-fg-muted">{description}</p>}
          {meta && <p className="sf-hero-meta mt-4 text-sm text-sf-fg-muted">{meta}</p>}
          <div className="sf-hero-actions mt-6 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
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
    <div className="sf-hero-bg mb-10 flex flex-col items-center gap-6 px-4 pb-8 pt-14 sm:flex-row sm:items-end md:px-8" aria-busy="true" aria-label="Loading">
      <Skeleton round={round} className={cn('size-48 shrink-0 md:size-56', !round && '!rounded-sf-md')} />
      <div className="w-full max-w-md space-y-3">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-14 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  )
}
