import { useEffect, useState } from 'react'
import { Minus, Square, Copy, X } from 'lucide-react'
import { appWindow } from '@/lib/desktop'
import { cn } from '@/ui'

function WindowButton({ label, onClick, danger, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'inline-flex h-full w-11 cursor-pointer items-center justify-center text-sf-fg-muted outline-none transition-colors duration-150 focus-visible:bg-sf-surface-3',
        danger ? 'hover:bg-sf-danger hover:text-white' : 'hover:bg-sf-surface-3 hover:text-sf-fg',
      )}
    >
      {children}
    </button>
  )
}

/** The window's own title bar (desktop app only): drag to move, double-click to maximise. */
export function Titlebar() {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    let off = () => {}
    let alive = true
    appWindow().then(async (w) => {
      if (!alive) return
      setMaximized(await w.isMaximized())
      off = await w.onResized(async () => alive && setMaximized(await w.isMaximized()))
    }).catch(() => { /* not running inside the desktop shell */ })
    return () => { alive = false; off() }
  }, [])

  const run = (fn) => () => appWindow().then(fn)

  return (
    <header className="sf-titlebar fixed inset-x-0 top-0 z-[1600] flex h-9 select-none items-center border-b border-sf-border bg-sf-bg">
      <div data-tauri-drag-region className="flex h-full min-w-0 flex-1 items-center gap-2 pl-3">
        <img src="/logo.svg" alt="" width="16" height="16" className="pointer-events-none size-4 rounded-sm" />
        <span className="pointer-events-none text-xs font-semibold tracking-wide text-sf-fg-muted">Saafy</span>
      </div>
      <WindowButton label="Minimise" onClick={run((w) => w.minimize())}><Minus size={15} aria-hidden="true" /></WindowButton>
      <WindowButton label={maximized ? 'Restore' : 'Maximise'} onClick={run((w) => w.toggleMaximize())}>
        {maximized ? <Copy size={12} aria-hidden="true" /> : <Square size={12} aria-hidden="true" />}
      </WindowButton>
      <WindowButton label="Close to tray" danger onClick={run((w) => w.close())}><X size={16} aria-hidden="true" /></WindowButton>
    </header>
  )
}
