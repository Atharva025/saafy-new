import { NavLink } from 'react-router-dom'
import { AudioLines, Plus, Heart } from 'lucide-react'
import { cn, FOCUS_RING, Cover } from '@/ui'
import { usePlayer } from '@/context/PlayerContext'
import { PRIMARY_NAV, SECONDARY_NAV } from './nav'
import { playlistCover } from './playlistArt'

const linkClass = ({ isActive }) =>
  cn(
    'group relative flex h-9 items-center gap-3 rounded-sf-md border px-2.5 text-[13px] font-medium sf-transition',
    FOCUS_RING,
    isActive
      ? 'border-sf-border bg-sf-surface-2 text-sf-fg font-semibold shadow-sf-1'
      : 'border-transparent text-sf-fg-muted hover:bg-sf-surface-2/75 hover:text-sf-fg',
  )

function NavItem({ item }) {
  const Icon = item.icon
  return (
    <NavLink to={item.to} end={item.end} className={linkClass}>
      {({ isActive }) => (
        <>
          <Icon size={17} aria-hidden="true" className={isActive ? 'text-sf-accent' : 'text-sf-fg-muted group-hover:text-sf-fg'} />
          <span className="truncate">{item.label}</span>
          {isActive && <span aria-hidden="true" className="ml-auto size-1.5 rounded-full bg-sf-accent" />}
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
      className="sf-elevated relative z-10 hidden w-sidebar shrink-0 flex-col gap-5 rounded-sf-xl bg-sf-surface-1 p-3 md:flex"
    >
      <NavLink to="/" className={cn('flex items-center gap-2.5 rounded-sf-md px-2 py-1.5', FOCUS_RING)}>
        <span className="grid size-8 shrink-0 place-items-center rounded-sf-md border border-sf-accent/25 bg-sf-accent-soft text-sf-accent">
          <AudioLines size={17} aria-hidden="true" />
        </span>
        <span className="sf-gradient-headline text-xl font-bold tracking-tight">Saafy</span>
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
            className={cn('grid size-6 place-items-center rounded-full text-sf-fg-muted cursor-pointer sf-transition hover:bg-sf-surface-2 hover:text-sf-fg', FOCUS_RING)}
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
                <span className="ml-auto rounded-full bg-sf-surface-3 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none text-sf-fg-muted">
                  {likedCount}
                </span>
              )}
            </NavLink>
          </li>
          {mine.map((p) => (
            <li key={p._id}>
              <NavLink to={`/playlist/${p._id}`} className={linkClass}>
                <Cover src={playlistCover(p)} className="!size-6 shrink-0 !rounded-sf-sm" />
                <span className="truncate">{p.name}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  )
}
