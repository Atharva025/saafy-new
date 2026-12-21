import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { Button, Modal, cn, FOCUS_RING } from '@/ui'
import { useToast } from '@/context/ToastContext'
import { TASTE_LANGUAGES, TASTE_ARTISTS } from './taste'
import { saveTaste } from './tasteSync'

function Group({ title, hint, items, picked, toggle }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold text-sf-fg">{title}</legend>
      <p className="mb-2 mt-0.5 text-xs text-sf-fg-muted">{hint}</p>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => {
          const on = picked.includes(item)
          return (
            <button key={item} type="button" aria-pressed={on} onClick={() => toggle(item)} className={cn('inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium transition-colors', FOCUS_RING, on ? 'border-sf-accent bg-sf-accent text-white' : 'border-sf-border bg-sf-surface-2 text-sf-fg-muted hover:border-sf-border-strong hover:bg-sf-surface-3 hover:text-sf-fg')}>
              {on && <Check size={14} aria-hidden="true" />}{item}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/**
 * "What do you like?" sheet. `welcome` is the two-step version a new account gets,
 * with room to say something in their own words.
 */
export default function TastePicker({ open, onClose, initial, welcome = false }) {
  const toast = useToast()
  const [step, setStep] = useState(0)
  const [note, setNote] = useState('')
  const [languages, setLanguages] = useState([])
  const [artists, setArtists] = useState([])

  useEffect(() => {
    if (!open) return
    setLanguages(initial.languages)
    setArtists(initial.artists)
    setStep(0)
    setNote('')
  }, [open, initial])

  const flip = (set) => (v) => set((l) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]))
  const keep = async (taste) => {
    onClose()
    if (!(await saveTaste(taste))) toast.error('Saved on this device only. Couldn’t reach your account.')
  }
  const save = () => keep({ languages, artists, note: note.trim() })
  const skip = () => keep({ languages: initial.languages, artists: initial.artists })

  return (
    <Modal
      open={open}
      onClose={skip}
      title={!welcome ? 'What do you like to listen to?' : step === 0 ? 'Welcome to Saafy' : 'Who do you listen to?'}
      footer={welcome ? (
        <>
          <Button variant="ghost" onClick={skip}>Skip for now</Button>
          {step === 1 && <Button variant="secondary" onClick={() => setStep(0)}>Back</Button>}
          {step === 0
            ? <Button variant="primary" onClick={() => setStep(1)}>Next</Button>
            : <Button variant="primary" onClick={save} disabled={!languages.length && !artists.length && !note.trim()}>Finish</Button>}
        </>
      ) : (
        <><Button variant="ghost" onClick={skip}>{initial.done ? 'Cancel' : 'Skip for now'}</Button><Button variant="primary" onClick={save} disabled={!languages.length && !artists.length}>Save</Button></>
      )}
    >
      <div className="flex flex-col gap-6">
        <p className="text-sm text-sf-fg-muted">
          {welcome ? `Step ${step + 1} of 2. ` : ''}Pick a few and Home will show music to match. You can change this any time.
        </p>
        {(!welcome || step === 0) && <Group title="Languages" hint="Choose any" items={TASTE_LANGUAGES} picked={languages} toggle={flip(setLanguages)} />}
        {(!welcome || step === 1) && <Group title="Artists" hint="Choose any" items={TASTE_ARTISTS} picked={artists} toggle={flip(setArtists)} />}
        {welcome && step === 1 && (
          <label className="flex flex-col gap-1 text-sm font-semibold text-sf-fg">
            In your own words
            <span className="text-xs font-normal text-sf-fg-muted">Optional. The assistant remembers this.</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} rows={2} placeholder="Old Hindi songs at night, no remixes" className={cn('mt-1 resize-none rounded-sf-md border border-sf-border bg-sf-surface-2 px-3 py-2 text-sm font-normal text-sf-fg placeholder:text-sf-fg-muted', FOCUS_RING)} />
          </label>
        )}
      </div>
    </Modal>
  )
}
