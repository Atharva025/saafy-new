import { Download, Link2 } from 'lucide-react'
import { Button, Modal } from '@/ui'
import { useToast } from '@/context/ToastContext'
import { closeInstallGuide, usePwa } from './usePwa'
import { installGuide } from './installGuide'
import { downloadWindowsApp, useWindowsApp } from './windowsApp'

/** Steps for browsers that can install Saafy but give websites no button for it (Safari, for one). */
export function InstallDialog() {
  const { guideOpen } = usePwa()
  return guideOpen ? <Guide /> : null
}

function Guide() {
  const toast = useToast()
  const windowsApp = useWindowsApp()
  const { where, steps, copyLink } = installGuide()

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin)
      toast.success('Link copied')
    } catch {
      toast.error('Could not copy. Copy the address from the address bar instead.')
    }
  }

  return (
    <Modal
      open
      onClose={closeInstallGuide}
      title="Install Saafy"
      footer={(
        <>
          {copyLink && <Button variant="secondary" icon={Link2} onClick={copy}>Copy link</Button>}
          <Button data-autofocus variant="primary" onClick={closeInstallGuide}>Got it</Button>
        </>
      )}
    >
      <div className="flex items-center gap-4">
        <img src="/icons/icon-192.png" alt="" width="56" height="56" className="size-14 shrink-0 rounded-[22%] shadow-sf-2" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-sf-fg">Its own window, its own icon</p>
          <p className="mt-0.5 text-sm text-sf-fg-muted">Free, takes a few seconds and stays up to date.</p>
        </div>
      </div>
      <p className="mb-1 mt-6 text-xs font-medium text-sf-fg-muted">{where}</p>
      <ol className="divide-y divide-sf-border">
        {steps.map(([Icon, title, hint], i) => (
          <li key={title} className="flex items-center gap-4 py-3">
            <span className="w-3 shrink-0 text-sm font-semibold tabular-nums text-sf-fg-subtle" aria-hidden="true">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-sf-fg">{title}</p>
              <p className="mt-0.5 text-sm text-sf-fg-muted">{hint}</p>
            </div>
            <span className="grid size-9 shrink-0 place-items-center rounded-sf-md border border-sf-border bg-sf-surface-2 text-sf-fg-muted">
              <Icon size={16} aria-hidden="true" />
            </span>
          </li>
        ))}
      </ol>
      {windowsApp && (
        <div className="mt-3 rounded-sf-lg border border-sf-border bg-sf-surface-2 p-4">
          <p className="text-sm font-medium text-sf-fg">Or get the Windows app</p>
          <p className="mt-0.5 text-sm text-sf-fg-muted">Keeps playing in the tray and works with your media keys.</p>
          <Button variant="secondary" size="sm" icon={Download} onClick={() => downloadWindowsApp(windowsApp)} className="mt-3">Download for Windows</Button>
        </div>
      )}
    </Modal>
  )
}
