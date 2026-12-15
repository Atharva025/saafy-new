import { useState } from 'react'
import { Heart, MoreHorizontal, Play, SkipBack, SkipForward, Shuffle, Sun, Moon, Plus } from 'lucide-react'
import {
  Button, IconButton, Surface, MediaCard, TrackRow, Shelf, Tabs, Slider, Skeleton, Badge, Modal, Cover, cn,
} from './index'

const SWATCHES = [
  ['bg', 'bg-sf-bg'], ['surface-1', 'bg-sf-surface-1'], ['surface-2', 'bg-sf-surface-2'], ['surface-3', 'bg-sf-surface-3'],
  ['accent', 'bg-sf-accent'], ['accent-soft', 'bg-sf-accent-soft'], ['success', 'bg-sf-success'], ['danger', 'bg-sf-danger'],
]

const TRACKS = [
  { id: 1, title: 'Midnight Drive', artist: 'Neon Harbor', album: 'City Lights', duration: 214 },
  { id: 2, title: 'Paper Planes', artist: 'The Quiet Hours', album: 'Small Hours', duration: 187 },
  { id: 3, title: 'A very long track title that must truncate cleanly instead of breaking the layout', artist: 'Various Artists With A Long Name', album: 'Compilation Vol. 2', duration: 305 },
]

function Section({ title, children }) {
  return (
    <section className="border-t border-sf-border py-8">
      <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-sf-fg-subtle">{title}</h2>
      {children}
    </section>
  )
}

/** Living reference for the design system. Route: #/styleguide */
export default function StyleGuide() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || 'dark')
  const [tab, setTab] = useState('songs')
  const [playingId, setPlayingId] = useState(2)
  const [liked, setLiked] = useState(false)
  const [progress, setProgress] = useState(35)
  const [open, setOpen] = useState(false)

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    setTheme(next)
  }

  return (
    <div className="fixed inset-0 z-[1000] overflow-y-auto bg-sf-bg font-sf text-sf-fg sf-scroll">
      <main className="mx-auto max-w-5xl px-5 pb-24 pt-10">
        <header className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Saafy design system</h1>
            <p className="mt-1 text-sm text-sf-fg-muted">Tokens and primitives. Everything below uses only <code>sf-*</code> tokens.</p>
          </div>
          <Button variant="secondary" icon={theme === 'dark' ? Sun : Moon} onClick={toggleTheme}>
            {theme === 'dark' ? 'Light' : 'Dark'}
          </Button>
        </header>

        <Section title="Color tokens">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SWATCHES.map(([name, cls]) => (
              <div key={name}>
                <div className={cn('h-14 rounded-sf-md border border-sf-border', cls)} />
                <p className="mt-1.5 text-xs text-sf-fg-muted">{name}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-1">
            <p className="text-sf-fg">Primary text — fg</p>
            <p className="text-sf-fg-muted">Secondary text — fg-muted</p>
            <p className="text-sf-fg-subtle">Tertiary text — fg-subtle</p>
          </div>
        </Section>

        <Section title="Type">
          <p className="text-4xl font-extrabold tracking-tight">Display 36</p>
          <p className="mt-2 text-xl font-bold tracking-tight">Section title 20</p>
          <p className="mt-2 text-sm font-medium">Body / track title 14</p>
          <p className="mt-1 text-sm text-sf-fg-muted">Meta / artist 13</p>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" icon={Play}>Play</Button>
            <Button variant="secondary" icon={Plus}>Add to playlist</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Delete</Button>
            <Button variant="primary" loading>Loading</Button>
            <Button variant="secondary" size="sm">Small</Button>
            <Button variant="primary" size="lg">Large</Button>
            <Button variant="secondary" disabled>Disabled</Button>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <IconButton icon={Shuffle} label="Shuffle" />
            <IconButton icon={SkipBack} label="Previous" />
            <IconButton icon={Play} label="Play" solid size="lg" />
            <IconButton icon={SkipForward} label="Next" />
            <IconButton icon={Heart} label={liked ? 'Unlike' : 'Like'} active={liked} onClick={() => setLiked((v) => !v)} />
          </div>
        </Section>

        <Section title="Tabs · Badge">
          <Tabs value={tab} onChange={setTab} tabs={[{ id: 'songs', label: 'Songs' }, { id: 'albums', label: 'Albums' }, { id: 'artists', label: 'Artists' }]} />
          <div className="mt-4 flex gap-2"><Badge>New</Badge><Badge tone="accent">Live</Badge><Badge tone="success">Downloaded</Badge><Badge tone="danger">Explicit</Badge></div>
        </Section>

        <Section title="Track list">
          <Surface level={1} className="p-2">
            {TRACKS.map((t, i) => (
              <TrackRow
                key={t.id}
                track={t}
                index={i}
                active={playingId === t.id}
                playing={playingId === t.id}
                onPlay={() => setPlayingId(t.id)}
                actions={<IconButton icon={MoreHorizontal} label={`More options for ${t.title}`} size="sm" />}
              />
            ))}
          </Surface>
        </Section>

        <Section title="Shelf · Media cards">
          <Shelf title="Made for you" subtitle="Based on what you play">
            {['Late Night', 'Focus Flow', 'Road Trip', 'Throwbacks', 'Chill Mix', 'Workout', 'Acoustic'].map((n) => (
              <MediaCard key={n} title={n} subtitle="Playlist · 24 songs" onClick={() => {}} onPlay={() => {}} />
            ))}
          </Shelf>
          <Shelf title="Artists">
            {['Neon Harbor', 'The Quiet Hours', 'Ada Vale'].map((n) => (
              <MediaCard key={n} round title={n} subtitle="Artist" onClick={() => {}} />
            ))}
          </Shelf>
        </Section>

        <Section title="Player controls">
          <Surface level={1} className="flex items-center gap-4 p-3">
            <Cover className="size-14" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">Paper Planes</p>
              <p className="truncate text-sm text-sf-fg-muted">The Quiet Hours</p>
              <Slider value={progress} onChange={setProgress} label="Seek" valueText={`${progress} percent`} className="mt-1" />
            </div>
          </Surface>
        </Section>

        <Section title="Loading · Dialog">
          <div className="flex items-center gap-4">
            <div className="w-40"><Skeleton className="aspect-square w-full" /><Skeleton className="mt-3 h-4 w-3/4" /><Skeleton className="mt-2 h-3 w-1/2" /></div>
            <Skeleton round className="size-16" />
            <Button variant="secondary" onClick={() => setOpen(true)}>Open dialog</Button>
          </div>
          <Modal
            open={open}
            onClose={() => setOpen(false)}
            title="Delete playlist?"
            footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="danger" onClick={() => setOpen(false)}>Delete</Button></>}
          >
            This permanently removes the playlist and cannot be undone.
          </Modal>
        </Section>
      </main>
    </div>
  )
}
