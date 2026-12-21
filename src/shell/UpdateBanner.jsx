import { RefreshCw, X } from 'lucide-react'
import { Button, IconButton } from '@/ui'
import { applyUpdate, dismissUpdate, usePwa } from './usePwa'

/** A small pill when a new version of the app is ready. Nothing changes until you choose to update. */
export function UpdateBanner() {
  const { updateReady } = usePwa()
  if (!updateReady) return null
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--sf-mobile-nav-h,0px)+var(--sf-player-h,64px)+var(--sf-player-gap,16px)*2+12px)] z-[1500] flex justify-center px-3">
      <div className="sf-glass-strong pointer-events-auto flex max-w-full items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5 text-sm font-semibold text-sf-fg">
        <RefreshCw size={15} aria-hidden="true" className="shrink-0 text-sf-accent" />
        <span className="min-w-0 truncate">A new version of Saafy is ready.</span>
        <Button variant="primary" size="sm" onClick={applyUpdate} className="!h-7 !rounded-full !px-3 !text-xs">Update</Button>
        <IconButton icon={X} size="sm" label="Not now" onClick={dismissUpdate} />
      </div>
    </div>
  )
}
