import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { cn } from '@/ui/cn'
import { TruncationTooltip } from '@/ui/Tooltip'
import ImportSpotifyDialog from './ImportSpotifyDialog'
import { ShellContext } from './shellContext'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { AssistantActions } from './assistant/runActions'
import AuthDialog from './AuthDialog'
import { TasteProfile } from './TasteProfile'
import { VoiceAssistant } from './voice/VoiceAssistant'
import CreatePlaylistDialog from './CreatePlaylistDialog'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { PlayerBar } from './PlayerBar'
import { MobileNav } from './MobileNav'
import { useAccount } from './useAccount'
import { ResumePrompt } from './ResumePrompt'
import { ClipDialog } from './ClipDialog'
import { usePerfProbe } from './usePerfProbe'
import { CommandPalette } from './CommandPalette'
import { OfflineBanner } from './OfflineBanner'
import { UpdateBanner } from './UpdateBanner'
import { InstallDialog } from './InstallDialog'
import { WhatsNewDialog } from './WhatsNewDialog'
import { hasNews, markNewsSeen } from './whatsNew'
import { installApp } from './usePwa'
import { Titlebar } from './Titlebar'
import { isDesktop } from '@/lib/desktop'
import { ShortcutsDialog } from './ShortcutsDialog'
import { useShortcuts } from './useShortcuts'

/**
 * New application frame:
 *   [ Sidebar | TopBar + scrolling page ]
 *   [ PlayerBar (persistent) ]   [ MobileNav (<md) ]
 * Pages render through <Outlet/>.
 */
export default function AppShell() {
  const { user, onLoginSuccess, signOut } = useAccount()
  usePerfProbe()
  const { createPlaylist } = usePlayer()
  const toast = useToast()
  const [authOpen, setAuthOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [importing, setImporting] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  useShortcuts({ onHelp: () => setShortcutsOpen(true) })

  // Ctrl/Cmd+K toggles the command palette from anywhere
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const openCreate = () => (user ? setCreating(true) : setAuthOpen(true))

  // a newly opened page starts at the top; Back and Forward are left alone
  const { pathname } = useLocation()
  const navigationType = useNavigationType()
  useEffect(() => {
    if (navigationType !== 'POP') document.getElementById('main-content')?.scrollTo(0, 0)
  }, [pathname, navigationType])

  const [newsOpen, setNewsOpen] = useState(false)
  const openNews = useCallback(() => { setNewsOpen(true); markNewsSeen() }, [])
  const closeNews = useCallback(() => setNewsOpen(false), [])

  // After an update, say what changed once. Wait for a quiet moment: no other dialog, nobody typing,
  // and not over a link someone was sent.
  useEffect(() => {
    if (!hasNews() || /^\/(shared|clip|public-playlist)\//.test(pathname)) return undefined
    const timer = setInterval(() => {
      const busy = document.hidden
        || document.querySelector('[role="dialog"], [aria-label="Continue listening"]')
        || document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')
      if (busy) return
      clearInterval(timer)
      if (hasNews()) openNews() // it may have been opened from Settings meanwhile
    }, 1200)
    return () => clearInterval(timer)
  }, [pathname, openNews])

  const install = async () => { if (await installApp()) toast.success('Saafy is installed. Open it from your apps.') }

  const openImport = () => (user ? setImporting(true) : setAuthOpen(true))
  const shell = { user, openAuth: () => setAuthOpen(true), openCreate, openImport, openPalette: () => setPaletteOpen(true), openNews, install }

  return (
    <ShellContext.Provider value={shell}>
    <div
      className={cn('sf-app fixed inset-0 flex bg-sf-bg text-sf-fg [--sf-mobile-nav-h:calc(60px_+_env(safe-area-inset-bottom,0px))] md:gap-0 md:p-2 md:[--sf-mobile-nav-h:0px]', pathname === '/assistant' && '[--sf-player-h:56px] [--sf-player-gap:10px]')}
    >
      <div aria-hidden="true" className="sf-ambient">
        <div className="sf-ambient-orb sf-ambient-orb-a" />
        <div className="sf-ambient-orb sf-ambient-orb-b" />
      </div>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[1200] focus:rounded-full focus:bg-sf-primary focus:px-4 focus:py-2 focus:text-sf-on-primary"
        onClick={(e) => { e.preventDefault(); document.getElementById('main-content')?.focus() }}
      >
        Skip to content
      </a>

      {isDesktop && <Titlebar />}
      <OfflineBanner />
      {!newsOpen && <UpdateBanner />}
      <ResumePrompt user={user} hidden={newsOpen} />
      <InstallDialog />
      <WhatsNewDialog open={newsOpen} onClose={closeNews} actions={{ install, palette: () => setPaletteOpen(true) }} />
      <ClipDialog />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        user={user}
        onCreatePlaylist={openCreate}
        onImport={openImport}
        onSignIn={() => setAuthOpen(true)}
        onSignOut={signOut}
        onShowShortcuts={() => setShortcutsOpen(true)}
        onShowNews={openNews}
        onInstall={install}
      />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <Sidebar onCreatePlaylist={openCreate} />

      <div className="sf-workspace relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden md:rounded-sf-xl md:border md:border-sf-border md:shadow-sf-2">
        <div
          id="main-content"
          tabIndex={-1}
          className={cn('sf-scroll sf-stage flex-1 overflow-y-auto outline-none', pathname === '/assistant'
            // a fixed-height page: the chat scrolls inside it, so nothing slides under the composer or player
            ? 'flex flex-col pb-[calc(var(--sf-player-h)+var(--sf-mobile-nav-h)+var(--sf-player-gap)+8px)] [&>:first-child]:shrink-0'
            : 'pb-[calc(var(--sf-player-h)+var(--sf-mobile-nav-h)+var(--sf-player-gap)*2+12px)]')}
        >
          <TopBar user={user} onSignIn={() => setAuthOpen(true)} onSignOut={signOut} onOpenPalette={() => setPaletteOpen(true)} onInstall={install} />
          <main className={cn('mx-auto w-full max-w-screen-2xl sf-page px-4 md:px-8', pathname === '/assistant' ? 'flex min-h-0 flex-1 flex-col pt-2.5 md:pt-4' : 'py-6 md:py-8')}>
            <Outlet context={shell} />
          </main>
        </div>
      </div>

      <PlayerBar />
      <AssistantActions userId={user ? user.id || user._id : null} />
      {import.meta.env.DEV && user && <VoiceAssistant />}
      <TasteProfile userId={user ? user.id || user._id : null} />
      <MobileNav />

      <AuthDialog isOpen={authOpen} onClose={() => setAuthOpen(false)} onLoginSuccess={onLoginSuccess} />
      <TruncationTooltip />
      <ImportSpotifyDialog isOpen={importing} onClose={() => setImporting(false)} userId={user ? user.id || user._id : null} />
      <CreatePlaylistDialog
        isOpen={creating}
        onClose={() => setCreating(false)}
        userId={user ? user.id || user._id : null}
        createPlaylist={createPlaylist}
        onCreated={(name) => toast.success(`Playlist “${name}” created`)}
      />
    </div>
    </ShellContext.Provider>
  )
}
