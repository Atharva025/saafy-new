import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { TruncationTooltip } from '@/ui/Tooltip'
import ImportSpotifyDialog from './ImportSpotifyDialog'
import { ShellContext } from './shellContext'
import { usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import AuthDialog from './AuthDialog'
import CreatePlaylistDialog from './CreatePlaylistDialog'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { PlayerBar } from './PlayerBar'
import { MobileNav } from './MobileNav'
import { useAccount } from './useAccount'

/**
 * New application frame:
 *   [ Sidebar | TopBar + scrolling page ]
 *   [ PlayerBar (persistent) ]   [ MobileNav (<md) ]
 * Pages render through <Outlet/>.
 */
export default function AppShell() {
  const { user, onLoginSuccess, signOut } = useAccount()
  const { createPlaylist } = usePlayer()
  const toast = useToast()
  const [authOpen, setAuthOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [importing, setImporting] = useState(false)

  const openCreate = () => (user ? setCreating(true) : setAuthOpen(true))

  // a newly opened page starts at the top; Back and Forward are left alone
  const { pathname } = useLocation()
  const navigationType = useNavigationType()
  useEffect(() => {
    if (navigationType !== 'POP') document.getElementById('main-content')?.scrollTo(0, 0)
  }, [pathname, navigationType])

  const openImport = () => (user ? setImporting(true) : setAuthOpen(true))
  const shell = { user, openAuth: () => setAuthOpen(true), openCreate, openImport }

  return (
    <ShellContext.Provider value={shell}>
    <div
      className="sf-app fixed inset-0 flex gap-2 bg-sf-bg text-sf-fg [--sf-mobile-nav-h:60px] md:p-2 md:[--sf-mobile-nav-h:0px]"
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

      <Sidebar onCreatePlaylist={openCreate} />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <div
          id="main-content"
          tabIndex={-1}
          className="sf-scroll sf-panel flex-1 overflow-y-auto pb-[calc(var(--sf-player-h)+var(--sf-mobile-nav-h)+var(--sf-player-gap)*2+12px)] outline-none md:rounded-sf-xl md:bg-sf-surface-1"
        >
          <TopBar user={user} onSignIn={() => setAuthOpen(true)} onSignOut={signOut} />
          <main className="mx-auto w-full max-w-screen-2xl sf-page px-4 py-6 md:px-8 md:py-8">
            <Outlet context={shell} />
          </main>
        </div>
      </div>

      <PlayerBar />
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
