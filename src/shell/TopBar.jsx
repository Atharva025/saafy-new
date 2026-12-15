import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Sun, Moon, LogOut, ChevronLeft, ChevronRight, AudioLines } from 'lucide-react'
import { Button, IconButton, ShellSearch, cn, FOCUS_RING } from '@/ui'
import { useTheme } from '@/context/ThemeContext'

export function TopBar({ user, onSignIn, onSignOut }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const { isDark, toggleTheme } = useTheme()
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
    <header className="sf-glass-strong sticky top-0 z-20 !border-x-0 !border-t-0 !shadow-none">
      <div className="flex h-[3.75rem] items-center gap-2.5 px-3 md:gap-4 md:px-5">
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label="Saafy home"
          className={cn('grid size-9 place-items-center rounded-full text-sf-accent hover:bg-sf-surface-2 md:hidden', FOCUS_RING)}
        >
          <AudioLines size={17} aria-hidden="true" />
        </button>
        <div className="hidden items-center gap-0.5 rounded-full border border-sf-border bg-sf-surface-2/70 p-0.5 md:inline-flex">
          <IconButton icon={ChevronLeft} label="Go back" size="sm" onClick={() => navigate(-1)} className="!size-7" />
          <IconButton icon={ChevronRight} label="Go forward" size="sm" onClick={() => navigate(1)} className="!size-7" />
        </div>

        <ShellSearch
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onSubmit={(e) => { e.preventDefault(); go(query.trim()) }}
          onFocus={() => !onSearchPage && query === '' && navigate('/search')}
          onClear={() => {
            setQuery('')
            if (onSearchPage) go('')
          }}
        />

        <div className="ml-auto flex items-center gap-1.5">
          <IconButton
            icon={isDark ? Sun : Moon}
            label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            size="sm"
            onClick={toggleTheme}
            className="!size-8 border border-sf-border bg-sf-surface-2/60"
          />
          {user ? (
            <>
              <button
                type="button"
                onClick={() => navigate('/settings')}
                aria-label={`Account settings for ${user.displayName || user.username}`}
                className={cn(
                  'flex h-8 items-center gap-2 rounded-full border border-sf-border bg-sf-surface-2/80 pl-1 pr-2.5 cursor-pointer sf-transition hover:border-sf-border-strong hover:bg-sf-surface-3',
                  FOCUS_RING,
                )}
              >
                <span className="grid size-6 place-items-center rounded-full bg-sf-accent text-xs font-bold text-white">
                  {initial}
                </span>
                <span className="hidden max-w-28 truncate text-xs font-semibold text-sf-fg sm:block">
                  {user.displayName || user.username}
                </span>
              </button>
              <IconButton
                icon={LogOut}
                label="Sign out"
                size="sm"
                onClick={onSignOut}
                className="hidden !size-8 border border-sf-border bg-sf-surface-2/60 sm:inline-flex"
              />
            </>
          ) : (
            <Button variant="primary" size="sm" onClick={onSignIn} className="mr-0.5 h-8 px-3.5 text-xs">
              Sign in
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
