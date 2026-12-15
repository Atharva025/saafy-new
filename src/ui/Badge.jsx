import { cn } from './cn'

const TONES = {
  neutral: 'bg-sf-surface-3 text-sf-fg',
  accent: 'bg-sf-accent-soft text-sf-accent',
  success: 'bg-sf-surface-3 text-sf-success',
  danger: 'bg-sf-surface-3 text-sf-danger',
}

export function Badge({ tone = 'neutral', className, children }) {
  return (
    <span className={cn('inline-flex h-5 items-center rounded-full px-2 text-xs font-semibold uppercase tracking-wide', TONES[tone], className)}>
      {children}
    </span>
  )
}
