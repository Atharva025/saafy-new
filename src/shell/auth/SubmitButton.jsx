import { ArrowRight, Loader2 } from 'lucide-react'
import { cn, FOCUS_RING } from '@/ui'

/** The one main action of the form: solid, quiet, with its own working state. */
export function SubmitButton({ busy, children, busyText }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className={cn(
        'group relative mt-6 flex h-[3.25rem] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#e2461f] text-[15px] font-semibold tracking-tight text-white',
        'shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] transition-[background-color,transform,box-shadow] duration-200',
        'hover:bg-[#f4512a] active:scale-[0.985] disabled:cursor-progress disabled:bg-[#e2461f]/70',
        FOCUS_RING,
      )}
    >
      {busy ? (
        <>
          <Loader2 size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> {busyText}
        </>
      ) : (
        <>
          {children}
          <ArrowRight size={17} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-1" />
        </>
      )}
    </button>
  )
}
