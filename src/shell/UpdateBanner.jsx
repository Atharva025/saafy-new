import { RefreshCw, X } from 'lucide-react'
import { Button, IconButton } from '@/ui'
import { applyUpdate, dismissUpdate, usePwa } from './usePwa'

/** A small pill when a new version of the app is ready. Nothing changes until you choose to update. */
export function UpdateBanner() {
  const { updateReady, updateDismissed, updating, updateProgress, updateFailed } = usePwa()
  if (!updateReady || updateDismissed) return null
  const message = updating ? 'Updating Saafy…'
    : updateFailed ? 'The update did not work. Check your connection.' : 'A new version of Saafy is ready.'
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--sf-mobile-nav-h,0px)+var(--sf-player-h,64px)+var(--sf-player-gap,16px)*2+12px)] z-[1500] flex justify-center px-3">
      <div className="sf-glass-strong pointer-events-auto flex max-w-full items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5 text-sm font-semibold text-sf-fg animate-[sf-rise_var(--sf-dur-3)_var(--sf-ease)]">
        <RefreshCw size={15} aria-hidden="true" className={updating ? 'shrink-0 animate-spin text-sf-accent motion-reduce:animate-none' : 'shrink-0 text-sf-accent'} />
        <span className="min-w-0 truncate">{message}</span>
        {/* not announced: a screen reader would read out every step */}
        {updating && updateProgress !== null && <span aria-hidden="true" className="tabular-nums text-sf-fg-muted">{updateProgress}%</span>}
        <Button variant="primary" size="sm" disabled={updating} onClick={applyUpdate} className="!h-7 !px-3">{updateFailed ? 'Try again' : 'Update'}</Button>
        {!updating && <IconButton icon={X} size="sm" label="Not now" onClick={dismissUpdate} />}
      </div>
    </div>
  )
}
