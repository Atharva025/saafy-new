import { useEffect, useRef, useState } from 'react'
import { RotateCw, WifiOff, X } from 'lucide-react'
import { IconButton } from '@/ui'
import { useToast } from '@/context/ToastContext'
import { checkConnection, useOfflineReason, useOnline } from './useOnline'

/** A quiet pill at the top while offline; a toast when the connection returns. */
export function OfflineBanner() {
  const online = useOnline()
  const why = useOfflineReason()
  const toast = useToast()
  const wasOffline = useRef(false)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    if (!online) { wasOffline.current = true; return }
    setHidden(false)
    if (wasOffline.current) { wasOffline.current = false; toast.success('Back online') }
  }, [online, toast])

  if (online || hidden) return null
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[calc(var(--sf-topbar-h)+0.5rem)] z-[1500] flex justify-center px-3">
      <div className="sf-glass-strong pointer-events-auto flex max-w-full items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5 text-sm font-semibold text-sf-fg">
        <WifiOff size={15} aria-hidden="true" className="shrink-0 text-sf-danger" />
        <span className="min-w-0">
          You're offline. Playing songs already loaded still works.
          {import.meta.env.DEV && why && <span className="block truncate text-[11px] font-normal text-sf-fg-muted">{why}</span>}
        </span>
        <IconButton icon={RotateCw} size="sm" label="Check the connection again" onClick={checkConnection} />
        <IconButton icon={X} size="sm" label="Hide this message" onClick={() => setHidden(true)} />
      </div>
    </div>
  )
}
