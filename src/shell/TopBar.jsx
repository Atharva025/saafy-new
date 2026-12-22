import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Sun, Moon, LogOut, ChevronLeft, ChevronRight, AudioLines, Command, Mic, Download } from 'lucide-react'
import { Button, IconButton, ShellSearch, cn, FOCUS_RING } from '@/ui'
import { useTheme } from '@/context/ThemeContext'
import { talk } from './voice/talk'
import { voiceSupported } from './voice/voiceStore'
import { usePwa } from './usePwa'

const IS_MAC = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || '')

export function TopBar({ user, onSignIn, onSignOut, onOpenPalette, onInstall }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const { isDark, toggleTheme } = useTheme()
  const { installed } = usePwa()
  const onSearchPage = location.pathname === '/search'
  const [query, setQuery] = useState(onSearchPage ? params.get('q') || '' : '')

  useEffect(() => {
    setQuery(onSearchPage ? params.get('q') || '' : '')
  }, [onSearchPage, params])

  const go = (q) => navigate(`/search${q ? `?q=${encodeURIComponent(q)}` : ''}`, { replace: onSearchPage })
  useEffect(() => {
    if (!onSearchPage) return undefined
    const t = setTimeout(() => {
      if ((params.get('q') || '') !== query.trim()) go(query.trim())
    }, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, onSearchPage])

  const initial = (user?.displayName || user?.username || '?').charAt(0).toUpperCase()
  const searchRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return
      e.preventDefault()
      searchRef.current?.querySelector('input')?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <header className="sf-topbar sticky top-0 z-20 pt-[env(safe-area-inset-top)]">
      <div className="flex h-[3.75rem] land:h-12 items-center gap-2.5 px-3 md:gap-4 md:px-5">
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label="Saafy home"
          className={cn('grid size-9 place-items-center rounded-full text-sf-accent hover:bg-sf-surface-2 md:hidden', FOCUS_RING)}
        >
          <AudioLines size={17} aria-hidden="true" />
        </button>
        <div className="sf-control-cluster hidden items-center gap-0.5 rounded-full border border-sf-border bg-sf-surface-2/70 p-0.5 md:inline-flex">
          <IconButton icon={ChevronLeft} label="Go back" size="sm" onClick={() => navigate(-1)} className="!size-7" />
          <IconButton icon={ChevronRight} label="Go forward" size="sm" onClick={() => navigate(1)} className="!size-7" />
        </div>

        <div className="flex min-w-0 flex-1 md:justify-center">
        <ShellSearch
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onSubmit={(e) => { e.preventDefault(); go(query.trim()) }}
          onFocus={() => !onSearchPage && query === '' && navigate('/search')}
          onClear={() => {
            setQuery('')
            searchRef.current?.querySelector('input')?.focus()
            if (onSearchPage) go('')
          }}
          className="w-full"
        />
        </div>

        <div className="sf-control-cluster sf-account-cluster ml-auto inline-flex items-center gap-0.5 rounded-full border border-sf-border p-0.5">
          {import.meta.env.DEV && user && voiceSupported() && (
            <IconButton icon={Mic} label="Talk to the assistant" title="Talk to the assistant (V)" size="sm" onClick={talk} className="!size-8" />
          )}
          {!installed && (
            <button
              type="button"
              onClick={onInstall}
              aria-label="Install app"
              title="Install Saafy as an app"
              className={cn('inline-flex h-8 min-w-8 cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-sf-fg-muted sf-transition hover:bg-sf-surface-2 hover:text-sf-fg active:scale-[0.97] lg:px-3 lg:text-sf-fg', FOCUS_RING)}
            >
              <Download size={16} aria-hidden="true" />
              <span className="whitespace-nowrap max-lg:hidden">Install app</span>
            </button>
          )}
          <IconButton
            icon={Command}
            label="Open command palette"
            title={`Command palette (${IS_MAC ? '⌘' : 'Ctrl'} K)`}
            size="sm"
            onClick={onOpenPalette}
            className="!size-8 max-md:hidden"
          />
          <IconButton
            icon={isDark ? Sun : Moon}
            label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            size="sm"
            onClick={toggleTheme}
            className="!size-8 max-[419px]:hidden"
          />
          {user ? (
            <>
              <span className="sf-cluster-divider max-[419px]:hidden" aria-hidden="true" />
              <button
                type="button"
                onClick={() => navigate('/settings')}
                aria-label={`Account settings for ${user.displayName || user.username}`}
                className={cn('sf-account-trigger', FOCUS_RING)}
              >
                <span className="sf-account-avatar">{initial}</span>
                <span className="sf-account-name hidden sm:block">
                  {user.displayName || user.username}
                </span>
              </button>
              <span className="sf-cluster-divider hidden sm:block" aria-hidden="true" />
              <IconButton
                icon={LogOut}
                label="Sign out"
                size="sm"
                onClick={onSignOut}
                className="sf-account-signout hidden !size-8 sm:inline-flex"
              />
            </>
          ) : (
            <>
              <span className="sf-cluster-divider max-[419px]:hidden" aria-hidden="true" />
              <Button variant="primary" size="sm" onClick={onSignIn} className="!h-8 !rounded-full !px-3.5 !text-xs !shadow-none">
                Sign in
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
