import { CloudOff, RotateCw, TriangleAlert } from 'lucide-react'
import { Button, Surface } from '@/ui'
import { useOnline } from './useOnline'

/**
 * Shown when a page can't load. Says what happened, and offers Retry.
 * When the browser is offline it says so, since that is the likely cause.
 */
export function ErrorState({ title = "Couldn't load this", message, onRetry, className }) {
  const online = useOnline()
  const Icon = online ? TriangleAlert : CloudOff
  return (
    <Surface level={1} role="alert" className={`sf-empty sf-empty-state flex flex-col items-center gap-3 px-6 py-12 text-center ${className || ''}`}>
      <span className="grid size-12 place-items-center rounded-full border border-sf-danger/25 bg-sf-danger/10 text-sf-danger">
        <Icon size={22} aria-hidden="true" />
      </span>
      <div>
        <p className="text-base font-semibold text-sf-fg">{online ? title : "You're offline"}</p>
        <p className="mt-1 max-w-sm text-sm text-sf-fg-muted">
          {online ? message || 'Something went wrong. Please try again.' : 'Check your connection. This will load again when you are back online.'}
        </p>
      </div>
      {onRetry && <Button variant="secondary" icon={RotateCw} onClick={onRetry}>Try again</Button>}
    </Surface>
  )
}
