import { NavLink } from 'react-router-dom'
import { AudioLines, Plus, Heart } from 'lucide-react'
import { cn, FOCUS_RING, Cover } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { PRIMARY_NAV, SECONDARY_NAV, TABS } from './nav'
import { playlistCover } from './playlistArt'

const linkClass = ({ isActive }) =>
  cn(
    'group relative flex h-9 items-center gap-3 overflow-hidden rounded-sf-md px-2.5 text-[13px] font-medium sf-transition touch:h-11',
    FOCUS_RING,
    isActive
      ? 'sf-nav-link--active text-sf-fg font-semibold'
      : 'text-sf-fg-muted hover:bg-sf-surface-2/75 hover:text-sf-fg',
  )

// Below lg the sidebar is a rail: the label sits under the icon, so nothing has to be guessed.
const railClass = ({ isActive }) =>
  cn(
    'relative flex h-15 w-full shrink-0 flex-col items-center justify-center gap-1 rounded-sf-md text-[11px] font-semibold sf-transition land:h-11 land:gap-0.5 land:text-[10px]',
    FOCUS_RING,
    isActive ? 'bg-sf-surface-3 text-sf-accent' : 'text-sf-fg-muted hover:text-sf-fg',
  )

function RailItem({ item: { to, end, label, short, icon: Icon } }) {
  return (
    <NavLink to={to} end={end} aria-label={label} className={railClass}>
      <Icon size={22} aria-hidden="true" className="land:size-4.5" />
      {short || label}
    </NavLink>
  )
}

function NavItem({ item }) {
  const Icon = item.icon
  return (
    <NavLink to={item.to} end={item.end} className={linkClass} title={item.label} aria-label={item.label}>
      {({ isActive }) => (
        <>
          <Icon size={17} aria-hidden="true" className={isActive ? 'text-sf-accent' : 'text-sf-fg-muted group-hover:text-sf-fg'} />
          <span className="truncate">{item.label}</span>
        </>
      )}
    </NavLink>
  )
}

export function Sidebar({ onCreatePlaylist }) {
  const { playlists = [], likedSongIds } = usePlayer()
  const likedCount = likedSongIds ? (likedSongIds.size ?? likedSongIds.length ?? 0) : 0
  const mine = playlists.filter((p) => p._id && p.name && !p.isLikedSongs)

  const covers = mine.filter((p) => p.songs?.length || p.image).slice(0, 12)

  return (
    <>
    <aside aria-label="Sidebar" className="sf-sidebar relative z-10 flex w-sidebar shrink-0 flex-col items-center gap-1 px-2 py-3 lg:hidden phone:hidden">
      <NavLink to="/" aria-label="Saafy home" className={cn('mb-2 grid size-11 shrink-0 place-items-center rounded-sf-md border border-sf-accent/25 bg-sf-accent-soft text-sf-accent land:hidden', FOCUS_RING)}>
        <AudioLines size={21} aria-hidden="true" />
      </NavLink>
      <nav aria-label="Primary" className="flex w-full flex-col gap-1 land:gap-0">
        {[...TABS, ...SECONDARY_NAV].map((i) => <RailItem key={i.to} item={i} />)}
      </nav>
      <section aria-label="Your playlists" className="mt-3 flex w-full flex-col items-center gap-1 border-t border-sf-border pt-3 land:hidden">
        <NavLink to="/playlist/liked-songs-playlist-id" aria-label="Liked songs" className={cn('grid size-14 place-items-center rounded-sf-md', FOCUS_RING)}>
          <span className="grid size-11 place-items-center rounded-sf-sm border border-sf-accent/25 bg-sf-accent-soft text-sf-accent"><Heart size={18} fill="currentColor" aria-hidden="true" /></span>
        </NavLink>
        {covers.map((p) => (
          <NavLink key={p._id} to={`/playlist/${p._id}`} aria-label={p.name} className={cn('grid size-14 place-items-center rounded-sf-md', FOCUS_RING)}>
            <Cover src={playlistCover(p)} alt="" className="!size-11 !rounded-sf-sm" />
          </NavLink>
        ))}
        <button type="button" aria-label="Create playlist" onClick={onCreatePlaylist} className={cn('grid size-11 cursor-pointer place-items-center rounded-full text-sf-fg-muted hover:text-sf-fg', FOCUS_RING)}>
          <Plus size={20} aria-hidden="true" />
        </button>
      </section>
    </aside>

    <aside
      aria-label="Sidebar"
      className="sf-sidebar relative z-10 hidden w-sidebar shrink-0 flex-col gap-5 p-3 lg:flex"
    >
      <NavLink to="/" className={cn('flex items-center gap-2.5 rounded-sf-md px-2 py-1.5', FOCUS_RING)}>
        <span className="grid size-8 shrink-0 place-items-center rounded-sf-md border border-sf-accent/25 bg-sf-accent-soft text-sf-accent">
          <AudioLines size={17} aria-hidden="true" />
        </span>
        <span className="text-xl text-sf-fg font-bold tracking-tight">Saafy</span>
      </NavLink>

      <nav aria-label="Primary" className="flex flex-col gap-0.5">
        {PRIMARY_NAV.map((i) => <NavItem key={i.to} item={i} />)}
      </nav>

      <nav aria-label="More" className="flex flex-col gap-0.5">
        <p className="px-2.5 pb-1.5 sf-eyebrow">Discover</p>
        {SECONDARY_NAV.map((i) => <NavItem key={i.to} item={i} />)}
      </nav>

      <section aria-label="Your playlists" className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center justify-between px-2.5 pb-1.5">
          <p className="sf-eyebrow">Your library</p>
          <button
            type="button"
            aria-label="Create playlist"
            title="Create playlist"
            onClick={onCreatePlaylist}
            className={cn('grid size-6 touch:size-11 touch:-my-2.5 touch:-mr-2.5 place-items-center rounded-full text-sf-fg-muted cursor-pointer sf-transition hover:bg-sf-surface-2 hover:text-sf-fg', FOCUS_RING)}
          >
            <Plus size={14} aria-hidden="true" />
          </button>
        </div>
        {/* bottom padding keeps the last items clear of the floating player */}
        <ul className="sf-scroll flex-1 space-y-0.5 overflow-y-auto pb-[calc(var(--sf-player-h)+var(--sf-player-gap))]">
          <li>
            <NavLink to="/playlist/liked-songs-playlist-id" className={linkClass}>
              <span className="grid size-6 shrink-0 place-items-center rounded-sf-sm border border-sf-accent/25 bg-sf-accent-soft text-sf-accent">
                <Heart size={12} fill="currentColor" aria-hidden="true" />
              </span>
              <span className="truncate">Liked songs</span>
              {likedCount > 0 && (
                <span className="ml-auto rounded-full border border-sf-border/70 bg-sf-surface-3/90 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none text-sf-fg-muted">
                  {likedCount}
                </span>
              )}
            </NavLink>
          </li>
          {mine.map((p) => (
            <li key={p._id}>
              <NavLink to={`/playlist/${p._id}`} className={linkClass}>
                <Cover src={playlistCover(p)} className="!size-6 shrink-0 !rounded-sf-sm ring-1 ring-white/[0.08] shadow-sf-1" />
                <span className="truncate">{p.name}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </section>
    </aside>
    </>
  )
}
