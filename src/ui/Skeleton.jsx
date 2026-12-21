import { cn } from './cn'

/** Loading placeholder. Size it with className (e.g. "h-4 w-32" or "aspect-square w-40"). */
export function Skeleton({ className, round = false }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative overflow-hidden bg-[var(--sf-placeholder)]',
        round ? 'rounded-full' : 'rounded-sf-sm',
        'after:absolute after:inset-0 after:-translate-x-full after:bg-gradient-to-r after:from-transparent after:via-sf-fg/5 after:to-transparent',
        'after:animate-[sf-shimmer_1.4s_infinite] motion-reduce:after:hidden',
        className,
      )}
    />
  )
}
