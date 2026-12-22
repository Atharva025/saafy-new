import { NavLink } from 'react-router-dom'
import { cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { MOBILE_NAV } from './nav'

/** Frosted bottom tab bar shown below md (sidebar is hidden there). */
export function MobileNav() {
  const { isImmersiveOpen } = usePlayer()
  if (isImmersiveOpen) return null

  return (
    <nav
      aria-label="Primary"
      className="sf-mobile-nav sf-glass fixed inset-x-0 bottom-0 z-30 flex h-[var(--sf-mobile-nav-h)] items-stretch !border-x-0 !border-b-0 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {MOBILE_NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              'relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium sf-transition',
              FOCUS_RING,
              isActive ? 'text-sf-fg' : 'text-sf-fg-subtle',
              isActive && 'after:absolute after:top-1 after:h-0.5 after:w-6 after:rounded-full after:bg-sf-accent after:content-[""]',
            )
          }
        >
          <Icon size={21} aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
