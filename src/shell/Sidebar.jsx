import { NavLink } from 'react-router-dom'
import { AudioLines, Plus, Heart } from 'lucide-react'
import { cn, FOCUS_RING, Cover } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { PRIMARY_NAV, SECONDARY_NAV } from './nav'
import { playlistCover } from './playlistArt'

const linkClass = ({ isActive }) =>
  cn(
    'group relative flex h-9 items-center gap-3 rounded-sf-md border px-2.5 text-[13px] font-medium sf-transition max-lg:size-11 max-lg:justify-center max-lg:px-0',
    FOCUS_RING,
    isActive
      ? 'sf-nav-link--active border-sf-border bg-sf-surface-2 text-sf-fg font-semibold shadow-sf-1'
      : 'border-transparent text-sf-fg-muted hover:bg-sf-surface-2/75 hover:text-sf-fg',
  )

function NavItem({ item }) {
  const Icon = item.icon
  return (
    <NavLink to={item.to} end={item.end} className={linkClass} title={item.label} aria-label={item.label}>
      {({ isActive }) => (
        <>
          <Icon size={17} aria-hidden="true" className={isActive ? 'text-sf-accent' : 'text-sf-fg-muted group-hover:text-sf-fg'} />
          <span className="truncate max-lg:hidden">{item.label}</span>
          
        </>
      )}
    </NavLink>
  )
}

export function Sidebar({ onCreatePlaylist }) {
  const { playlists = [], likedSongIds } = usePlayer()
  const likedCount = likedSongIds ? (likedSongIds.size ?? likedSongIds.length ?? 0) : 0
  const mine = playlists.filter((p) => p._id && p.name && !p.isLikedSongs)

  return (
    <aside
      aria-label="Sidebar"
      className="sf-sidebar relative z-10 hidden w-sidebar shrink-0 flex-col gap-5 p-3 max-lg:items-center max-lg:px-2 md:flex"
    >
      <NavLink to="/" className={cn('flex items-center gap-2.5 rounded-sf-md px-2 py-1.5 max-lg:px-0', FOCUS_RING)}>
        <span className="grid size-8 shrink-0 place-items-center rounded-sf-md border border-sf-accent/25 bg-sf-accent-soft text-sf-accent shadow-[0_0_20px_-6px_var(--sf-accent)]">
          <AudioLines size={17} aria-hidden="true" />
        </span>
        <span className="sf-gradient-headline text-xl font-bold tracking-tight max-lg:hidden">Saafy</span>
      </NavLink>

      <nav aria-label="Primary" className="flex flex-col gap-0.5 max-lg:items-center">
        {PRIMARY_NAV.map((i) => <NavItem key={i.to} item={i} />)}
      </nav>

      <nav aria-label="More" className="flex flex-col gap-0.5 max-lg:items-center">
        <p className="px-2.5 pb-1.5 sf-eyebrow max-lg:hidden">Discover</p>
        {SECONDARY_NAV.map((i) => <NavItem key={i.to} item={i} />)}
      </nav>

      <section aria-label="Your playlists" className="flex min-h-0 flex-1 flex-col max-lg:items-center">
        <div className="flex items-center justify-between px-2.5 pb-1.5 max-lg:justify-center max-lg:px-0">
          <p className="sf-eyebrow max-lg:hidden">Your library</p>
          <button
            type="button"
            aria-label="Create playlist"
            title="Create playlist"
            onClick={onCreatePlaylist}
            className={cn('grid size-6 place-items-center rounded-full text-sf-fg-muted cursor-pointer sf-transition hover:bg-sf-surface-2 hover:text-sf-fg', FOCUS_RING)}
          >
            <Plus size={14} aria-hidden="true" />
          </button>
        </div>
        {/* bottom padding keeps the last items clear of the floating player */}
        <ul className="sf-scroll flex-1 space-y-0.5 max-lg:w-full max-lg:[&_a]:justify-center max-lg:[&_a]:px-0 max-lg:[&_a]:size-11 overflow-y-auto pb-[calc(var(--sf-player-h)+var(--sf-player-gap))]">
          <li>
            <NavLink to="/playlist/liked-songs-playlist-id" className={linkClass}>
              <span className="grid size-6 shrink-0 place-items-center rounded-sf-sm border border-sf-accent/25 bg-sf-accent-soft text-sf-accent">
                <Heart size={12} fill="currentColor" aria-hidden="true" />
              </span>
              <span className="truncate max-lg:hidden">Liked songs</span>
              {likedCount > 0 && (
                <span className="ml-auto rounded-full max-lg:hidden border border-sf-border/70 bg-sf-surface-3/90 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none text-sf-fg-muted">
                  {likedCount}
                </span>
              )}
            </NavLink>
          </li>
          {mine.map((p) => (
            <li key={p._id}>
              <NavLink to={`/playlist/${p._id}`} className={linkClass}>
                <Cover src={playlistCover(p)} className="!size-6 shrink-0 !rounded-sf-sm ring-1 ring-white/[0.08] shadow-sf-1" />
                <span className="truncate max-lg:hidden">{p.name}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  )
}
