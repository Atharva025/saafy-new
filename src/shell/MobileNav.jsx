import { NavLink, useLocation } from 'react-router-dom'
import { cn, FOCUS_RING } from '@/ui'
import { useIsPhone } from '@/ui/touch'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { PhonePlayer } from './PhonePlayer'
import { TABS } from './nav'

/** Phones: the player and the tabs in one floating panel. Wider screens, and phones held sideways, use the sidebar and PlayerBar. */
export function MobileNav() {
  const { currentSong, isImmersiveOpen } = usePlayer()
  const { pathname } = useLocation()
  const phone = useIsPhone()
  if (!phone || isImmersiveOpen) return null
  const at = TABS.findIndex((t) => t.to === pathname)

  return (
    <>
      <div aria-hidden="true" className="sf-dock-scrim" />
      <div className="sf-phone-dock">
        {currentSong && <PhonePlayer />}
        <nav aria-label="Primary" className={cn('relative mx-1 flex h-[var(--sf-tabs-h)] items-stretch', currentSong && 'sf-dock-divide')}>
          {/* one marker that slides to the open tab */}
          <span aria-hidden="true" className="sf-tab-marker" style={{ width: `${100 / TABS.length}%`, transform: `translateX(${Math.max(at, 0) * 100}%)`, opacity: at < 0 ? 0 : 1 }}><span /></span>
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => cn('relative flex min-w-0 flex-1 flex-col items-center gap-1 rounded-sf-lg pt-2 text-[11px] max-[359px]:text-[10px] font-semibold leading-4 sf-transition', FOCUS_RING, isActive ? 'text-sf-fg' : 'text-sf-fg-muted')}
            >
              {({ isActive }) => (
                <>
                  <span className={cn('grid h-7 place-items-center', isActive && 'text-sf-accent')}><Icon size={21} strokeWidth={isActive ? 2.4 : 2} aria-hidden="true" /></span>
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </>
  )
}
