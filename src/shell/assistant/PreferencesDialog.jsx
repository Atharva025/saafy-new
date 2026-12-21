import { useState } from 'react'
import { AlertCircle, Check, Plus, X } from 'lucide-react'
import { Button, Modal, Skeleton, cn, FOCUS_RING } from '@/ui'
import { ERAS, LENGTHS, MAX_NOTES, cleanPreferences } from '@/backend/preferences.js'
import { readTaste, TASTE_LANGUAGES } from '../taste'
import { loadPreferences, savePreferences, useAssistant } from '../assistantStore'

const MIXES = [['familiar', 'Mostly familiar'], ['balanced', 'A mix'], ['new', 'Surprise me']]

function Choice({ on, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold sf-transition active:scale-[0.97]',
        on
          ? 'border-transparent bg-sf-primary text-sf-on-primary shadow-sf-1'
          : 'border-sf-border bg-sf-surface-2/50 text-sf-fg-muted shadow-[var(--sf-inset-highlight)] hover:border-sf-border-strong hover:bg-sf-surface-3 hover:text-sf-fg',
        FOCUS_RING,
      )}
    >
      {on && <Check size={12} strokeWidth={2.5} aria-hidden="true" />}
      {children}
    </button>
  )
}

function Group({ title, hint, count, max, children }) {
  return (
    <fieldset className="border-b border-sf-border pb-5 last:border-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        <legend className="text-sm font-semibold tracking-tight text-sf-fg">{title}</legend>
        {typeof max === 'number' && (
          <span className="text-[11px] font-medium tabular-nums text-sf-fg-subtle">{count} / {max}</span>
        )}
      </div>
      {hint && <p className="mt-0.5 text-xs leading-relaxed text-sf-fg-muted">{hint}</p>}
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </fieldset>
  )
}

/** A short list the listener types into: artists, or things to remember. */
function TextList({ label, placeholder, values, max, onChange }) {
  const [text, setText] = useState('')
  const full = values.length >= max
  const add = () => {
    const value = text.trim()
    if (!value || full) return
    if (!values.some((v) => v.toLowerCase() === value.toLowerCase())) onChange([...values, value])
    setText('')
  }
  return (
    <div className="w-full">
      <div className="flex items-center gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }}
          maxLength={120}
          disabled={full}
          aria-label={label}
          placeholder={full ? 'The list is full' : placeholder}
          className={cn(
            'min-w-0 flex-1 rounded-full border border-sf-border bg-sf-surface-2/70 px-4 py-2 text-sm text-sf-fg shadow-[var(--sf-inset-highlight)] sf-transition placeholder:text-sf-fg-subtle hover:border-sf-border-strong focus:border-sf-accent/55 disabled:opacity-60',
            FOCUS_RING,
          )}
        />
        <Button size="sm" icon={Plus} onClick={add} disabled={!text.trim() || full}>Add</Button>
      </div>
      {values.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {values.map((value) => (
            <li
              key={value}
              className="inline-flex max-w-full items-center gap-1 rounded-full border border-sf-border bg-sf-surface-2/80 py-1 pl-3 pr-1 text-xs font-medium text-sf-fg shadow-[var(--sf-inset-highlight)]"
            >
              <span className="truncate">{value}</span>
              <button
                type="button"
                aria-label={`Remove ${value}`}
                onClick={() => onChange(values.filter((v) => v !== value))}
                className={cn('grid size-5 shrink-0 cursor-pointer place-items-center rounded-full text-sf-fg-subtle sf-transition hover:bg-sf-surface-3 hover:text-sf-danger', FOCUS_RING)}
              >
                <X size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Mounted only once preferences have loaded, so saving can't wipe what is stored. */
function PreferencesForm({ initial, onClose }) {
  const [draft, setDraft] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))
  const toggle = (key, value) => set({ [key]: draft[key].includes(value) ? draft[key].filter((v) => v !== value) : [...draft[key], value] })

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFailed(false)
    const ok = await savePreferences(draft)
    setSaving(false)
    if (ok) onClose()
    else setFailed(true)
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <Group title="Languages" hint="Leave empty to get any language.">
        {TASTE_LANGUAGES.map((l) => <Choice key={l} on={draft.languages.includes(l)} onClick={() => toggle('languages', l)}>{l}</Choice>)}
      </Group>
      <Group title="Eras">
        {ERAS.map((era) => <Choice key={era} on={draft.eras.includes(era)} onClick={() => toggle('eras', era)}>{era}</Choice>)}
      </Group>
      <Group title="How adventurous?">
        {MIXES.map(([value, label]) => <Choice key={value} on={draft.adventure === value} onClick={() => set({ adventure: value })}>{label}</Choice>)}
      </Group>
      <Group title="Playlist length">
        {LENGTHS.map((n) => <Choice key={n} on={draft.length === n} onClick={() => set({ length: n })}>{n} songs</Choice>)}
      </Group>
      <Group title="Favourite artists" count={draft.favourite.length} max={20}>
        <TextList label="Add a favourite artist" placeholder="Artist name" max={20} values={draft.favourite} onChange={(favourite) => set({ favourite })} />
      </Group>
      <Group title="Never suggest" hint="Use the artist’s name as it appears on their songs." count={draft.avoid.length} max={20}>
        <TextList label="Add an artist to never suggest" placeholder="Artist name" max={20} values={draft.avoid} onChange={(avoid) => set({ avoid })} />
      </Group>
      <Group title="What it remembers" hint="It adds to this when you tell it what you like. Remove anything that’s wrong." count={draft.notes.length} max={MAX_NOTES}>
        <TextList label="Add something to remember" placeholder="For example: no remixes" max={MAX_NOTES} values={draft.notes} onChange={(notes) => set({ notes })} />
      </Group>
      <div className="sticky -bottom-5 -mx-6 -mb-5 flex items-center justify-end gap-2 border-t border-sf-border bg-[var(--sf-surface-1)]/90 px-6 py-4 backdrop-blur-md">
        {failed && (
          <p role="alert" className="mr-auto flex items-center gap-1.5 text-xs text-sf-danger">
            <AlertCircle size={13} aria-hidden="true" className="shrink-0" />
            <span>Couldn’t save. Try again.</span>
          </p>
        )}
        <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
        <Button variant="primary" size="sm" type="submit" loading={saving}>Save preferences</Button>
      </div>
    </form>
  )
}

export function PreferencesDialog({ open, onClose }) {
  const { preferences, saved, preferencesError } = useAssistant()
  // Before the first save, start from what they picked on the home page.
  const taste = readTaste()
  const initial = preferences && (saved ? preferences : cleanPreferences({ ...preferences, languages: taste.languages, favourite: taste.artists }))

  return (
    <Modal open={open} onClose={onClose} title="Your assistant" size="lg">
      {initial ? (
        <PreferencesForm initial={initial} onClose={onClose} />
      ) : preferencesError ? (
        <div role="alert" className="sf-alert sf-alert--danger flex items-center justify-between gap-3 px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-sf-fg">
            <AlertCircle size={16} aria-hidden="true" className="shrink-0 text-sf-danger" />
            <span>Couldn’t load your preferences.</span>
          </p>
          <Button size="sm" onClick={loadPreferences}>Try again</Button>
        </div>
      ) : (
        <div role="status" aria-label="Loading your preferences" className="flex flex-col gap-5">
          {[5, 4, 3].map((count, g) => (
            <div key={g} className="border-b border-sf-border pb-5 last:border-0 last:pb-0">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-2 h-3 w-48" />
              <div className="mt-3 flex flex-wrap gap-2">
                {Array.from({ length: count }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-20 !rounded-full" />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  )
}
