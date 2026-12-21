import { useState } from 'react'
import { Music2 } from 'lucide-react'
import { cn } from './cn'

/** Square artwork with a graceful fallback. `round` for artists. */
// JioSaavn artwork exists in 50, 150 and 500px versions; ask for the one that fits so
// a 40px thumbnail doesn't download a 500px image.
const SIZED = /-(?:50x50|150x150|500x500)(\.(?:jpg|jpeg|png|webp))$/i
const srcSetFor = (src) => {
  if (typeof src !== 'string' || !SIZED.test(src)) return undefined
  return [50, 150, 500].map((w) => `${src.replace(SIZED, `-${w}x${w}$1`)} ${w}w`).join(', ')
}

export function Cover({ src, alt = '', round = false, framed = false, sizes = '96px', priority = false, className }) {
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState('')
  const showImage = src && !failed
  const loading = showImage && loaded !== src
  return (
    <div
      className={cn(
        'relative aspect-square overflow-hidden bg-[var(--sf-placeholder)] text-sf-fg-subtle',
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
          srcSet={srcSetFor(src)}
          sizes={srcSetFor(src) ? sizes : undefined}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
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
