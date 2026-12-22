import { cn } from './cn'
import { Surface } from './Card'

/**
 * What a list or page shows when it has nothing in it: icon, one-line title,
 * an optional sentence (children) and an optional next step (action).
 */
export function EmptyState({ icon: Icon, title, children, action, className }) {
  return (
    <Surface level={1} className={cn('sf-empty sf-empty-state flex flex-col items-center px-6 py-14 text-center', className)}>
      {Icon && <Icon size={24} aria-hidden="true" />}
      <p className="mt-4 text-base font-semibold text-sf-fg">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-sf-fg-muted">{children}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </Surface>
  )
}
