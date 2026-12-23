import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Sun, Moon, LogOut, ChevronLeft, ChevronRight, ArrowLeft, Command, Mic, Download } from 'lucide-react'
import { Button, IconButton, ShellSearch, cn, FOCUS_RING } from '@/ui'
import { useTheme } from '@/context/ThemeContext'
import { talk } from './voice/talk'
import { voiceSupported } from './voice/voiceStore'
import { usePwa } from './usePwa'
import { useIsPhone, useMedia } from '@/ui/touch'
import { AccountButton, AccountMenu } from './AccountMenu'
import { TABS, SECONDARY_NAV, barFor } from './nav'

const IS_MAC = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || '')

/** Whether the page has moved under the bar, and the name of the page once its own title is out of sight. */
function useScrolledTitle(pathname) {
  const [state, setState] = useState({ moved: false, title: '' })
  useEffect(() => {
    const scroller = document.getElementById('main-content')
    if (!scroller) return undefined
    const read = () => {
      const heading = scroller.querySelector('main h1')
      const moved = scroller.scrollTop > 6
      const title = moved && heading && heading.getBoundingClientRect().bottom < 56 ? heading.textContent : ''
      setState((s) => (s.moved === moved && s.title === title ? s : { moved, title }))
    }
    read()
    scroller.addEventListener('scroll', read, { passive: true })
    return () => scroller.removeEventListener('scroll', read)
  }, [pathname])
  return state
}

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

  const phone = useIsPhone()
  const desktop = useMedia('(min-width: 1100px)')
  const [menuOpen, setMenuOpen] = useState(false)
  const { moved, title } = useScrolledTitle(location.pathname)
  const bar = barFor(location.pathname)
  // opened from a link: there is nothing to go back to
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'))

  const search = (
    <ShellSearch
      ref={searchRef}
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      onSubmit={(e) => {
        e.preventDefault()
        go(query.trim())
        if (!desktop) e.currentTarget.querySelector('input')?.blur() // puts the keyboard away
      }}
      onFocus={() => !onSearchPage && query === '' && navigate('/search')}
      onClear={() => {
        setQuery('')
        searchRef.current?.querySelector('input')?.focus()
        if (onSearchPage) go('')
      }}
      className="w-full"
    />
  )

  if (!desktop) {
    const isPage = [...TABS, ...SECONDARY_NAV].some((n) => n.to === location.pathname)
    const showBack = phone ? bar === 'detail' : !isPage
    return (
      <header data-compact data-frost={moved || undefined} className="sf-topbar sticky top-0 z-20 pt-[env(safe-area-inset-top)]">
        <div className="flex h-[3.75rem] items-center gap-2 px-5 phone:h-[3.25rem] phone:px-2 land:h-12 land:px-3">
          {showBack && <IconButton icon={ArrowLeft} iconSize={22} label="Go back" onClick={back} className="!text-sf-fg" />}
          {!phone || bar === 'search' ? (
            <div className="min-w-0 flex-1 phone:pl-2">{search}</div>
          ) : (
            <p aria-hidden="true" className={cn('min-w-0 flex-1 truncate text-base font-semibold text-sf-fg', bar === 'root' && 'pl-2')}>
              {location.pathname === '/assistant' ? 'Assistant' : location.pathname === '/' ? title && 'Home' : title}
            </p>
          )}
          {(!phone || bar !== 'detail') && <AccountButton onClick={() => setMenuOpen(true)} />}
        </div>
        <AccountMenu open={menuOpen} onClose={() => setMenuOpen(false)} onSignOut={onSignOut} />
      </header>
    )
  }

  return (
    <header className="sf-topbar sticky top-0 z-20 pt-[env(safe-area-inset-top)]">
      <div className="flex h-[3.75rem] items-center gap-4 px-5">
        <div className="sf-control-cluster inline-flex items-center gap-0.5 rounded-full border border-sf-border bg-sf-surface-2/70 p-0.5">
          <IconButton icon={ChevronLeft} label="Go back" size="sm" onClick={() => navigate(-1)} className="!size-7" />
          <IconButton icon={ChevronRight} label="Go forward" size="sm" onClick={() => navigate(1)} className="!size-7" />
        </div>

        <div className="flex min-w-0 flex-1 justify-center">
          {search}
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
              className={cn('inline-flex h-8 touch:h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-semibold sf-transition hover:bg-sf-surface-2 hover:text-sf-fg active:scale-[0.97] px-3 text-sf-fg', FOCUS_RING)}
            >
              <Download size={16} aria-hidden="true" />
              <span className="whitespace-nowrap">Install app</span>
            </button>
          )}
          <IconButton
            icon={Command}
            label="Open command palette"
            title={`Command palette (${IS_MAC ? '⌘' : 'Ctrl'} K)`}
            size="sm"
            onClick={onOpenPalette}
            className="!size-8 touch:hidden"
          />
          <IconButton
            icon={isDark ? Sun : Moon}
            label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            size="sm"
            onClick={toggleTheme}
            className="!size-8"
          />
          {user ? (
            <>
              <span className="sf-cluster-divider" aria-hidden="true" />
              <button
                type="button"
                onClick={() => navigate('/settings')}
                aria-label={`Account settings for ${user.displayName || user.username}`}
                className={cn('sf-account-trigger', FOCUS_RING)}
              >
                <span className="sf-account-avatar">{initial}</span>
                <span className="sf-account-name">
                  {user.displayName || user.username}
                </span>
              </button>
              <span className="sf-cluster-divider" aria-hidden="true" />
              <IconButton
                icon={LogOut}
                label="Sign out"
                size="sm"
                onClick={onSignOut}
                className="sf-account-signout !size-8"
              />
            </>
          ) : (
            <>
              <span className="sf-cluster-divider" aria-hidden="true" />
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
