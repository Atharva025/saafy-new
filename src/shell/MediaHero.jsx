import { Play, Shuffle } from 'lucide-react'
import { Button, Cover, Skeleton, cn } from '@/ui'

/**
 * Header for album / artist / playlist pages. The artwork itself carries the
 * colour: a faint, blurred wash of it sits behind the header and fades into
 * the page, the way premium players tint a release page.
 */
export function MediaHero({ image, eyebrow, title, meta, description, round = false, onPlay, onShuffle, disabled, children }) {
  return (
    <header className="sf-hero-bg -mx-4 mb-4 px-4 pb-8 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8">
      {image && (
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_25%,transparent)]">
          {/* backgroundImage is runtime artwork data, so it can't be a class */}
          <div className="sf-wash absolute inset-0 scale-110 bg-cover bg-center opacity-50 blur-3xl saturate-150" style={{ backgroundImage: `url("${image}")` }} />
        </div>
      )}
      {/* phones: small artwork beside the title and full-width buttons, so the songs start on the first screen */}
      <div className="relative grid grid-cols-[auto_minmax(0,1fr)] grid-rows-[1fr_auto] gap-x-6 phone:gap-x-4">
        <div className="sf-hero-cover row-span-2 self-end phone:row-span-1">
          <Cover src={image} priority sizes="224px" alt={title ? `${title} cover` : ''} round={round} framed className="size-48 shadow-sf-3 md:size-56 land:size-32 phone:size-30" />
        </div>
        <div className="min-w-0 max-w-3xl self-end phone:self-center">
          {eyebrow && <p className="sf-eyebrow">{eyebrow}</p>}
          <h1 className="sf-hero-title mt-2 line-clamp-2 text-sf-fg phone:mt-1">{title}</h1>
          {description && <p className="mt-3 line-clamp-3 max-w-xl text-sm text-sf-fg-muted land:hidden phone:mt-1.5 phone:line-clamp-2">{description}</p>}
          {meta && <p className="sf-hero-meta mt-4 text-sm text-sf-fg-muted land:mt-2 phone:mt-1.5 phone:line-clamp-2 phone:text-[13px]">{meta}</p>}
        </div>
        <div className="sf-hero-actions mt-6 flex flex-wrap items-center gap-3 land:mt-3 phone:col-span-2 phone:mt-4 phone:gap-2 phone:[&>.sf-btn]:flex-1">
          <Button variant="primary" size="lg" icon={Play} onClick={onPlay} disabled={disabled}>Play</Button>
          <Button variant="secondary" size="lg" icon={Shuffle} onClick={onShuffle} disabled={disabled}>Shuffle</Button>
          {children && <div className="flex items-center gap-1 phone:w-full phone:justify-around">{children}</div>}
        </div>
      </div>
    </header>
  )
}

export function MediaHeroSkeleton({ round = false }) {
  return (
    <div className="sf-hero-bg -mx-4 mb-4 flex items-end gap-6 px-4 pb-8 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8 phone:items-center phone:gap-4" aria-busy="true" aria-label="Loading">
      <Skeleton round={round} className={cn('size-48 shrink-0 md:size-56 land:size-32 phone:size-30', !round && '!rounded-sf-md')} />
      <div className="w-full max-w-md space-y-3">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-14 w-3/4 phone:h-8" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  )
}
