import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { Button, Modal, cn, FOCUS_RING } from '@/ui'
import { APP_VERSION, longDate, shortVersion } from '@/updates'
import { RELEASES } from './whatsNew'
import { usePwa } from './usePwa'
import { WhatsNewArt } from './WhatsNewArt'

const EARLIER = 5

/**
 * The release notes, on one page: the latest release in full, earlier ones folded up below it.
 * `actions` maps a feature's `cta.action` to what it does.
 */
export function WhatsNewDialog({ open, onClose, actions }) {
  return (
    <Modal open={open} onClose={onClose} title="What's new in Saafy" size="xl" bare className="!max-w-xl">
      <Notes onClose={onClose} actions={actions} />
    </Modal>
  )
}

function Notes({ onClose, actions }) {
  const navigate = useNavigate()
  const { installed } = usePwa()
  const [latest, ...earlier] = RELEASES

  const run = (cta) => {
    onClose()
    if (cta.to) navigate(cta.to)
    // let this dialog close first, so focus and scroll lock are restored before the next one opens
    else setTimeout(() => actions[cta.action]?.(), 0)
  }
  // someone already using the app doesn't need to be asked to install it
  const ctaOf = (feature) => (feature.cta?.action === 'install' && installed ? null : feature.cta)

  return (
    <>
      <div className="flex shrink-0 items-center gap-2.5 border-b border-sf-border px-5 pb-3.5 pt-7 text-sm md:px-8 md:pt-4">
        <span className="font-semibold text-sf-fg">What&apos;s new</span>
      </div>

      <div className="sf-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-6 md:px-8 md:pt-7">
        <p className="text-[13px] font-medium text-sf-fg-muted">
          <time dateTime={latest.date}>{longDate(latest.date)}</time> · Version {shortVersion(latest.version)}
        </p>
        <h3 className="mt-2 text-balance text-2xl font-bold leading-tight tracking-tight text-sf-fg md:text-[28px]">{latest.title}</h3>
        <p className="mt-2.5 text-pretty text-[15px] leading-relaxed text-sf-fg-muted">{latest.summary}</p>
        <Release release={latest} ctaOf={ctaOf} run={run} className="mt-6" />

        {earlier.length > 0 && (
          <section aria-label="Earlier updates" className="mt-10 border-t border-sf-border pt-6">
            <h3 className="text-[13px] font-semibold text-sf-fg-muted">Earlier updates</h3>
            <div className="mt-1 divide-y divide-sf-border">
              {earlier.slice(0, EARLIER).map((r) => <Earlier key={r.version} release={r} ctaOf={ctaOf} run={run} />)}
            </div>
          </section>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-sf-border px-5 py-3.5 md:px-8">
        <span className="text-xs text-sf-fg-muted">You&apos;re on version {APP_VERSION}</span>
        <Button data-autofocus variant="primary" onClick={onClose} className="min-w-24">Got it</Button>
      </div>
    </>
  )
}

function Release({ release, ctaOf, run, className }) {
  const [lead, ...rest] = release.features
  return (
    <div className={cn('space-y-7', className)}>
      {lead && (
        <div>
          <WhatsNewArt name={lead.art} icon={lead.icon} />
          <h4 className="mt-4 text-[17px] font-semibold tracking-tight text-sf-fg">{lead.title}</h4>
          <FeatureText feature={lead} cta={ctaOf(lead)} run={run} />
        </div>
      )}
      {rest.map((feature) => (
        <div key={feature.title} className="flex gap-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-sf-md border border-sf-border bg-sf-surface-2 text-sf-accent"><feature.icon size={18} aria-hidden="true" /></span>
          <div className="min-w-0">
            <h4 className="text-[15px] font-semibold text-sf-fg">{feature.title}</h4>
            <FeatureText feature={feature} cta={ctaOf(feature)} run={run} />
          </div>
        </div>
      ))}
      <Changes title="Improved" items={release.improved} />
      <Changes title="Fixed" items={release.fixed} />
    </div>
  )
}

function FeatureText({ feature, cta, run }) {
  return (
    <>
      <p className="mt-1 text-pretty text-sm leading-relaxed text-sf-fg-muted">{feature.body}</p>
      {cta && <Button variant="secondary" size="sm" onClick={() => run(cta)} className="mt-3">{cta.label}</Button>}
    </>
  )
}

function Changes({ title, items }) {
  if (!items.length) return null
  return (
    <div>
      <h4 className="text-[15px] font-semibold text-sf-fg">{title}</h4>
      <ul className="mt-2 list-disc space-y-1.5 pl-[1.1rem] text-sm leading-relaxed text-sf-fg-muted marker:text-sf-fg-subtle">
        {items.map((line) => <li key={line} className="pl-1">{line}</li>)}
      </ul>
    </div>
  )
}

function Earlier({ release, ctaOf, run }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={cn('flex w-full cursor-pointer items-center gap-3 rounded-sf-sm py-3.5 text-left', FOCUS_RING)}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-sf-fg">{release.title}</span>
          <span className="mt-0.5 block text-[13px] text-sf-fg-muted">{longDate(release.date)} · Version {shortVersion(release.version)}</span>
        </span>
        <ChevronDown size={18} aria-hidden="true" className={cn('shrink-0 text-sf-fg-muted sf-transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="pb-6">
          <p className="text-pretty text-sm leading-relaxed text-sf-fg-muted">{release.summary}</p>
          <Release release={release} ctaOf={ctaOf} run={run} className="mt-5" />
        </div>
      )}
    </div>
  )
}
