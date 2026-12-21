import { Modal } from '@/ui'
import { SHORTCUTS } from './useShortcuts'

const Keys = ({ keys, alt, join = ' or ' }) => {
  const cap = (list) => (
    <span className="inline-flex items-center gap-1">
      {list.map((k) => (
        <kbd key={k} className="min-w-6 rounded-md border border-sf-border bg-sf-surface-2 px-1.5 py-0.5 text-center text-[11px] font-semibold text-sf-fg">{k}</kbd>
      ))}
    </span>
  )
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-x-1.5 gap-y-1 text-xs text-sf-fg-subtle">
      {cap(keys)}
      {alt && <><span aria-hidden="true">{join.trim()}</span>{cap(alt)}</>}
    </span>
  )
}

export function ShortcutsDialog({ open, onClose }) {
  const groups = [...new Set(SHORTCUTS.map((s) => s.group))]
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts" size="lg">
      <p className="mb-4 text-sm text-sf-fg-muted">Shortcuts work anywhere in the app except while you're typing in a field.</p>
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {groups.map((g) => (
          <section key={g} aria-label={g}>
            <h3 className="sf-eyebrow mb-2">{g}</h3>
            <ul className="divide-y divide-sf-border">
              {SHORTCUTS.filter((s) => s.group === g).map((s) => (
                <li key={s.label} className="flex items-center justify-between gap-4 py-2">
                  <span className="text-sm text-sf-fg">{s.label}</span>
                  <Keys keys={s.keys} alt={s.alt} join={s.join} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  )
}
