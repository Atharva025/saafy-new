import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, ListChecks } from 'lucide-react'
import { Button, Modal, cn, FOCUS_RING } from '@/ui'
import { releaseDate } from '@/changelog'
import { newsReleases } from './whatsNew'
import { usePwa } from './usePwa'
import { WhatsNewArt } from './WhatsNewArt'

/**
 * A short tour of what changed: one step per highlight, then the smaller improvements.
 * If several releases were missed, their steps are joined, newest first.
 * `actions` maps a highlight's `cta.action` to what it does.
 */
export function WhatsNewDialog({ open, onClose, actions }) {
  return (
    <Modal open={open} onClose={onClose} title="What's new in Saafy" size="xl" bare className="!max-w-3xl">
      <Tour onClose={onClose} actions={actions} />
    </Modal>
  )
}

function Tour({ onClose, actions }) {
  const navigate = useNavigate()
  const { installed } = usePwa()
  const uid = useId()
  const tabs = useRef([])
  const body = useRef(null)
  const [index, setIndex] = useState(0)

  const releases = newsReleases()
  const [latest] = releases
  const improvements = releases.flatMap((r) => r.improvements || [])
  const steps = [
    ...releases.flatMap((r) => r.highlights || []),
    ...(improvements.length ? [{ nav: 'Also improved', title: 'Also improved', icon: ListChecks, list: improvements }] : []),
  ]
  const step = steps[index]
  const last = index === steps.length - 1
  // someone already using the app doesn't need to be asked to install it
  const cta = step.cta?.action === 'install' && installed ? null : step.cta

  useEffect(() => { body.current?.scrollTo(0, 0) }, [index])

  const onTabKey = (e) => {
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    const next = move ? (index + move + steps.length) % steps.length : { Home: 0, End: steps.length - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    setIndex(next)
    tabs.current[next]?.focus()
  }

  const runCta = () => {
    onClose()
    if (cta.to) navigate(cta.to)
    // let this dialog close first, so focus and scroll lock are restored before the next one opens
    else setTimeout(() => actions[cta.action]?.(), 0)
  }

  return (
    <div className="flex min-h-0 flex-col md:grid md:h-[27rem] md:grid-cols-[14.5rem_minmax(0,1fr)]">
      <div className="flex shrink-0 flex-col gap-4 px-5 pb-4 pt-5 md:gap-5 md:border-r md:border-sf-border md:bg-sf-surface-2/50 md:px-3 md:pb-3">
        <div className="pr-10 md:px-2.5 md:pr-0">
          <p className="text-xs font-medium text-sf-fg-muted">What's new</p>
          <p className="mt-1 text-lg font-bold leading-tight tracking-tight text-sf-fg">{latest.title}</p>
          <p className="mt-1 text-xs text-sf-fg-muted">Version {latest.version}<span className="md:hidden"> · </span><br className="max-md:hidden" />{releaseDate(latest.date)}</p>
        </div>

        {/* a step list on larger screens, a progress bar on phones */}
        <div role="tablist" aria-label="Changes" onKeyDown={onTabKey} className="flex gap-1.5 md:sf-scroll md:min-h-0 md:flex-col md:gap-0.5 md:overflow-y-auto">
          {steps.map(({ nav, icon: Icon }, i) => (
            <button
              key={nav}
              ref={(el) => { tabs.current[i] = el }}
              type="button"
              role="tab"
              id={`${uid}-tab-${i}`}
              aria-selected={i === index}
              aria-controls={`${uid}-panel`}
              tabIndex={i === index ? 0 : -1}
              onClick={() => setIndex(i)}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-sf-md text-left text-[13px] font-medium sf-transition max-md:h-6 max-md:flex-1 md:h-10 md:shrink-0 md:px-2.5',
                FOCUS_RING,
                i === index ? 'text-sf-fg md:bg-sf-surface-3 md:font-semibold' : 'text-sf-fg-muted hover:text-sf-fg md:hover:bg-sf-surface-2',
              )}
            >
              <span aria-hidden="true" className={cn('h-1 w-full rounded-full sf-transition md:hidden', i <= index ? 'bg-sf-fg' : 'bg-sf-surface-3')} />
              <span className={cn('shrink-0 max-md:hidden', i === index && 'text-sf-accent')}><Icon size={16} aria-hidden="true" /></span>
              <span className="truncate max-md:sr-only">{nav}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div
          ref={body}
          role="tabpanel"
          id={`${uid}-panel`}
          aria-labelledby={`${uid}-tab-${index}`}
          aria-live="polite"
          // one height for every step on phones, so the buttons stay under your thumb
          className="sf-scroll min-h-0 flex-1 overflow-y-auto max-md:h-[19.5rem] max-md:flex-none max-md:shrink"
        >
          <div key={index} className="animate-[sf-fade_var(--sf-dur-3)_var(--sf-ease)]">
            {!step.list && <WhatsNewArt name={step.art} icon={step.icon} />}
            <div className={cn('px-5 md:px-7', step.list ? 'pb-5 pt-1 md:pt-8' : 'py-5')}>
              <h3 className="text-xl font-bold tracking-tight text-sf-fg">{step.title}</h3>
              {step.body && <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-sf-fg-muted">{step.body}</p>}
              {step.list && (
                <ul className="mt-4 space-y-3">
                  {step.list.map((line) => (
                    <li key={line} className="flex items-start gap-3 text-sm leading-relaxed text-sf-fg">
                      <Check size={16} aria-hidden="true" className="mt-[3px] shrink-0 text-sf-accent" />
                      {line}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 border-t border-sf-border px-5 py-3.5 md:px-7">
          {cta && <Button variant="secondary" onClick={runCta} className="mr-auto max-sm:!px-4">{cta.label}</Button>}
          <div className="ml-auto flex gap-2">
            {index > 0 && <Button variant="ghost" onClick={() => setIndex(index - 1)} className="!px-4">Back</Button>}
            <Button data-autofocus variant="primary" onClick={() => (last ? onClose() : setIndex(index + 1))} className="min-w-20">{last ? 'Done' : 'Next'}</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
