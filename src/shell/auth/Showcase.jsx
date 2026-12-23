import { AudioLines } from 'lucide-react'
import { cn } from '@/ui'

const fade = (on) => cn('absolute inset-0 transition-opacity duration-1000', on ? 'opacity-100' : 'opacity-0')

export function Showcase({ songs, index, onPick }) {
  const current = songs[index]
  return (
    <div className="relative m-2.5 hidden flex-col overflow-hidden rounded-[1.35rem] border border-white/[0.07] bg-white/[0.03] px-7 py-6 md:flex land:!hidden">
      {/* the cover's colours behind, the cover itself whole in front */}
      {songs.map((s, i) => (
        <div key={s.image} aria-hidden="true" className={fade(i === index)}>
          <img src={s.image} alt="" className="!h-full w-full scale-150 object-cover opacity-55 blur-3xl saturate-150" />
        </div>
      ))}
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/25 to-black/80" />

      <p className="relative flex items-center gap-2 text-base font-bold tracking-tight text-white">
        <AudioLines size={20} className="text-sf-accent" aria-hidden="true" /> Saafy
      </p>

      <div className="relative flex min-h-0 flex-1 items-center justify-center py-6">
        <div className="relative aspect-square w-[min(100%,19rem)] overflow-hidden rounded-2xl bg-white/[0.05] shadow-[0_30px_60px_-18px_rgba(0,0,0,0.85)] ring-1 ring-white/15">
          {songs.map((s, i) => <img key={s.image} src={s.image} alt="" className={cn(fade(i === index), '!h-full w-full object-cover')} />)}
        </div>
      </div>

      <div className="relative text-center">
        <p className="truncate text-[15px] font-semibold text-white">{current?.title || '\u00a0'}</p>
        <p className="mt-0.5 truncate text-xs text-white/60">{current?.artist || '\u00a0'}</p>
        <div className="mt-3 flex justify-center gap-1.5">
          {songs.map((s, i) => (
            <button key={s.image} type="button" tabIndex={-1} aria-hidden="true" onClick={() => onPick(i)} className="grid h-4 !min-h-0 !min-w-0 cursor-pointer place-items-center">
              <span className={cn('block h-1.5 rounded-full transition-all duration-500', i === index ? 'w-6 bg-white' : 'w-1.5 bg-white/30')} />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
