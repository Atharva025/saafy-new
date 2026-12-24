import { useNavigate } from 'react-router-dom'
import { BarChart3, ChevronRight, Disc3, Download, Gift, LogOut, Mic, Mic2, Moon, Settings, Sun, TrendingUp } from 'lucide-react'
import { Button, Modal, cn, FOCUS_RING } from '@/ui'
import { useIsPhone } from '@/ui/touch'
import { useTheme } from '@/context/ThemeContext'
import { useShell } from './shellContext'
import { usePwa } from './usePwa'
import { LAST_UPDATED } from '@/updates'
import { talk } from './voice/talk'
import { voiceSupported } from './voice/voiceStore'

function Row({ icon: Icon, children, onClick, leads }) {
  return (
    <button type="button" onClick={onClick} className={cn('flex min-h-13 w-full cursor-pointer items-center gap-4 rounded-sf-md px-2 text-left text-base font-medium text-sf-fg hover:bg-sf-surface-3 active:bg-sf-surface-3', FOCUS_RING)}>
      <Icon size={20} aria-hidden="true" className="shrink-0 text-sf-fg-muted" />
      <span className="flex-1">{children}</span>
      {leads && <ChevronRight size={18} aria-hidden="true" className="text-sf-fg-subtle" />}
    </button>
  )
}

/** The round button at the top right on phones and tablets. */
export function AccountButton({ onClick }) {
  const { user } = useShell()
  const name = user?.displayName || user?.username
  return (
    <button type="button" onClick={onClick} aria-haspopup="dialog" aria-label={name ? `Account and more, signed in as ${name}` : 'Account and more'} className={cn('grid size-11 shrink-0 cursor-pointer place-items-center rounded-full', FOCUS_RING)}>
      <span className={cn('grid size-9.5 place-items-center rounded-full text-[15px] font-bold', user ? 'sf-avatar text-white' : 'border border-sf-border-strong bg-sf-surface-2 text-sf-fg')}>
        {user ? name.charAt(0).toUpperCase() : <Settings size={17} aria-hidden="true" />}
      </span>
    </button>
  )
}

/** Everything that isn't a tab: account, theme, install, and on phones the less-used pages. */
export function AccountMenu({ open, onClose, onSignOut }) {
  const { user, openAuth, openNews, install } = useShell()
  const { isDark, toggleTheme } = useTheme()
  const { installed } = usePwa()
  const navigate = useNavigate()
  const phone = useIsPhone()
  const then = (fn) => () => { onClose(); fn() }
  const name = user?.displayName || user?.username

  return (
    <Modal open={open} onClose={onClose} title={name || 'Saafy'} size="sm">
      <div className="-mx-2 -my-2 flex flex-col">
        {!user && (
          <div className="mb-3 px-2">
            <p className="mb-3">Sign in to keep your playlists, likes and stats on every device.</p>
            <Button variant="primary" className="w-full" onClick={then(openAuth)}>Sign in</Button>
          </div>
        )}
        {phone && (
          <>
            <Row icon={Disc3} leads onClick={then(() => navigate('/releases'))}>New releases</Row>
            <Row icon={TrendingUp} leads onClick={then(() => navigate('/charts'))}>Charts</Row>
            <Row icon={Mic2} leads onClick={then(() => navigate('/artists'))}>Artists</Row>
            <Row icon={BarChart3} leads onClick={then(() => navigate('/stats'))}>Your stats</Row>
          </>
        )}
        <Row icon={Settings} leads onClick={then(() => navigate('/settings'))}>Settings</Row>
        <Row icon={isDark ? Sun : Moon} onClick={toggleTheme}>{isDark ? 'Use light theme' : 'Use dark theme'}</Row>
        {import.meta.env.DEV && user && voiceSupported() && <Row icon={Mic} onClick={then(talk)}>Talk to the assistant</Row>}
        {!installed && <Row icon={Download} onClick={then(install)}>Install app</Row>}
        <Row icon={Gift} onClick={then(openNews)}>What&apos;s new</Row>
        {user && <Row icon={LogOut} onClick={then(onSignOut)}>Sign out</Row>}
        <p className="px-2 pt-3 text-xs text-sf-fg-muted">Last updated {LAST_UPDATED}</p>
      </div>
    </Modal>
  )
}
