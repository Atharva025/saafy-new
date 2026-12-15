import { useState } from 'react'
import { Music2 } from 'lucide-react'
import { cn } from './cn'

/** Square artwork with a graceful fallback. `round` for artists. */
export function Cover({ src, alt = '', round = false, framed = false, className }) {
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState('')
  const showImage = src && !failed
  const loading = showImage && loaded !== src
  return (
    <div
      className={cn(
        'relative aspect-square overflow-hidden bg-sf-surface-2 text-sf-fg-subtle',
        round ? 'rounded-full' : 'rounded-sf-md',
        framed && 'sf-art-frame',
        loading && 'animate-pulse bg-sf-surface-3 motion-reduce:animate-none',
        className,
      )}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(src)}
          onError={() => setFailed(true)}
          className={cn('size-full object-cover transition-opacity duration-300', loading && 'opacity-0')}
        />
      ) : (
        <div className="grid size-full place-items-center" role={alt ? 'img' : undefined} aria-label={alt || undefined}>
          <Music2 size={24} aria-hidden="true" />
        </div>
      )}
    </div>
  )
}
