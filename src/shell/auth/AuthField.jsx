import { useId, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn, FOCUS_RING } from '@/ui'

/** Tall glass input with a leading icon and a label that floats up once there's text. */
export function AuthField({ label, icon: Icon, type = 'text', hint, ...rest }) {
  const id = useId()
  const [show, setShow] = useState(false)
  const secret = type === 'password'

  return (
    <div>
      <div className="group relative rounded-2xl border border-white/[0.14] bg-white/[0.05] transition-[border-color,background-color,box-shadow] duration-200 hover:border-white/20 focus-within:!border-sf-accent/70 focus-within:bg-white/[0.07] focus-within:shadow-[0_0_0_4px_rgba(240,110,70,0.14)]">
        <Icon size={17} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/35 transition-colors group-focus-within:text-sf-accent" />
        <input
          {...rest}
          id={id}
          type={secret && show ? 'text' : type}
          placeholder=" "
          spellCheck={false}
          autoCapitalize="none"
          className={cn('sf-auth-input peer block h-[3.25rem] w-full rounded-2xl bg-transparent pl-12 pt-4 text-[15px] font-medium text-white', secret ? 'pr-12' : 'pr-4')}
        />
        <label
          htmlFor={id}
          className="pointer-events-none absolute left-12 top-1.5 text-[11px] font-semibold text-white/45 transition-all duration-200 peer-placeholder-shown:top-1/2 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:text-sm peer-placeholder-shown:font-medium peer-focus:top-1.5 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:font-semibold"
        >
          {label}
        </label>
        {secret && (
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            className={cn('absolute right-2.5 top-1/2 grid size-9 !min-h-0 !min-w-0 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-white/40 hover:bg-white/10 hover:text-white', FOCUS_RING)}
          >
            {show ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          </button>
        )}
      </div>
      {hint}
    </div>
  )
}
