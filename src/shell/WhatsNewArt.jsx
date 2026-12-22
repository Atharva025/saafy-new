import { AudioLines, Disc3, Heart, Mic2, Music2, Play, Scissors, Search } from 'lucide-react'
import { cn } from '@/ui'

// Small pictures for the "What's new" steps, drawn with the app's own tokens so they follow the theme.
// Decorative: the text beside them says the same thing.

const Bar = ({ className }) => <span className={cn('block h-1.5 rounded-full bg-sf-fg/15', className)} />
const Tile = ({ className, children }) => (
  <span className={cn('grid size-14 place-items-center rounded-sf-lg border border-sf-border bg-sf-surface-2 text-sf-fg-subtle', className)}>{children}</span>
)

function InstallArt() {
  return (
    <div className="flex items-center gap-3.5">
      <Tile className="opacity-40 max-sm:hidden" />
      <Tile className="opacity-70" />
      <img src="/icons/icon-192.png" alt="" width="88" height="88" className="size-22 rounded-[22%] shadow-sf-3" />
      <Tile className="opacity-70" />
      <Tile className="opacity-40 max-sm:hidden" />
    </div>
  )
}

const WAVE = [22, 34, 26, 44, 30, 52, 40, 66, 84, 72, 94, 78, 100, 82, 90, 64, 74, 48, 36, 46, 28, 38, 24, 30, 20]
function ClipArt() {
  return (
    <div className="relative flex h-24 items-center gap-[5px]">
      {WAVE.map((h, i) => (
        <span key={i} style={{ height: `${h * 0.7}%` }} className={cn('w-1 rounded-full', i > 6 && i < 17 ? 'bg-sf-accent' : 'bg-sf-fg/20')} />
      ))}
      <span className="absolute inset-y-0 left-[27.2%] w-[40.8%] rounded-sf-lg border-2 border-sf-accent bg-sf-accent-soft" />
      <span className="absolute -top-3 left-[47.6%] grid size-7 -translate-x-1/2 place-items-center rounded-full bg-sf-primary text-sf-on-primary shadow-sf-2">
        <Scissors size={13} />
      </span>
    </div>
  )
}

function PaletteArt() {
  return (
    <div className="w-64 overflow-hidden rounded-sf-lg border border-sf-border-strong bg-sf-surface-1 shadow-sf-3">
      <div className="flex items-center gap-2.5 border-b border-sf-border px-3.5 py-2.5">
        <Search size={14} className="text-sf-accent" />
        <span className="h-3.5 w-px bg-sf-fg" />
        <Bar className="w-24" />
        <span className="ml-auto rounded-md border border-sf-border bg-sf-surface-2 px-1.5 py-0.5 text-[10px] font-semibold text-sf-fg-muted">Ctrl K</span>
      </div>
      <div className="space-y-0.5 p-1.5">
        {[[Music2, 'w-28'], [Mic2, 'w-20'], [Disc3, 'w-24']].map(([Icon, w], i) => (
          <div key={w} className={cn('flex items-center gap-2.5 rounded-sf-md px-2 py-1.5', i === 0 ? 'bg-sf-accent-soft text-sf-accent' : 'text-sf-fg-subtle')}>
            <Icon size={14} />
            <Bar className={w} />
          </div>
        ))}
      </div>
    </div>
  )
}

function DesignArt() {
  return (
    <div className="flex h-32 w-72 overflow-hidden rounded-sf-lg border border-sf-border-strong bg-sf-surface-1 shadow-sf-3">
      <div className="flex w-14 flex-col gap-2 border-r border-sf-border p-2.5">
        <AudioLines size={13} className="mb-0.5 text-sf-accent" />
        <Bar className="bg-sf-fg/35" /><Bar /><Bar /><Bar />
      </div>
      <div className="relative flex min-w-0 flex-1 flex-col gap-2.5 bg-gradient-to-b from-sf-accent/25 to-transparent to-60% p-3">
        <Bar className="h-2 w-20 bg-sf-fg/60" />
        <div className="grid grid-cols-4 gap-2">
          {['opacity-90', 'opacity-65', 'opacity-45', 'opacity-25'].map((o) => <span key={o} className={cn('aspect-square rounded-sf-sm bg-sf-accent', o)} />)}
        </div>
        <div className="absolute inset-x-3 bottom-2.5 flex items-center gap-2 rounded-full border border-sf-border-strong bg-sf-bg px-2 py-1.5">
          <span className="size-3.5 rounded-[4px] bg-sf-accent" />
          <Bar className="w-14" />
          <Heart size={10} className="ml-auto fill-current text-sf-accent" />
          <span className="grid size-4 place-items-center rounded-full bg-sf-primary text-sf-on-primary"><Play size={7} className="fill-current" /></span>
        </div>
      </div>
    </div>
  )
}

const ART = { install: InstallArt, clip: ClipArt, palette: PaletteArt, design: DesignArt }

export function WhatsNewArt({ name, icon: Icon }) {
  const Art = ART[name]
  return (
    <div aria-hidden="true" className="sf-news-stage grid h-40 shrink-0 select-none place-items-center overflow-hidden md:h-52">
      {Art ? <Art /> : <span className="grid size-20 place-items-center rounded-sf-xl bg-sf-accent-soft text-sf-accent"><Icon size={34} /></span>}
    </div>
  )
}
