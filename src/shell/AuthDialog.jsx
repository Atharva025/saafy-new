import { useEffect, useId, useState } from 'react'
import { Eye, EyeOff, AlertCircle, AudioLines, Check, Info } from 'lucide-react'
import { Button, Modal, Field, cn, FOCUS_RING } from '@/ui'
import { useToast } from '@/context/ToastContext'
import { registerUser, loginUser, searchSongs } from '@/lib/api'
import { encryptedSetItem, encryptedGetItem } from '@/lib/encryption'
import { coverOf } from './track'

const ART_QUERIES = ['Arijit Singh', 'Dua Lipa', 'AP Dhillon', 'The Weeknd', 'A.R. Rahman', 'Taylor Swift', 'Pritam', 'Ed Sheeran']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function strength(p) {
  let s = 0
  if (p.length >= 6) s++
  if (p.length >= 10) s++
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++
  if (/[0-9]/.test(p) || /[^A-Za-z0-9]/.test(p)) s++
  return { score: p ? s : 0, label: ['', 'Weak', 'Fair', 'Good', 'Strong'][p ? s : 0] }
}

function PasswordField({ label, value, onChange, autoComplete }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <Field label={label} type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} required className="[&_input]:pr-11" />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? 'Hide password' : 'Show password'}
        className={cn('absolute bottom-1 right-1 grid size-8 place-items-center rounded-full text-sf-fg-subtle cursor-pointer hover:text-sf-fg', FOCUS_RING)}
      >
        {show ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
      </button>
    </div>
  )
}

/** Mosaic of real album covers for the visual side of the dialog. */
function useArtwork(open) {
  const [art, setArt] = useState([])
  useEffect(() => {
    if (!open || art.length) return undefined
    let cancelled = false
    const qs = [...ART_QUERIES].sort(() => Math.random() - 0.5).slice(0, 3)
    Promise.allSettled(qs.map((q) => searchSongs(q, 0, 10))).then((res) => {
      if (cancelled) return
      const urls = [...new Set(res.flatMap((r) => (r.status === 'fulfilled' ? r.value?.data?.results || [] : []).map(coverOf)).filter(Boolean))]
      setArt(urls.sort(() => Math.random() - 0.5).slice(0, 12))
    })
    return () => { cancelled = true }
  }, [open, art.length])
  return art
}

export default function AuthDialog({ isOpen, onClose, onLoginSuccess }) {
  const toast = useToast()
  const art = useArtwork(isOpen)
  const tabsId = useId()
  const [mode, setMode] = useState('login') // 'login' | 'register' | 'forgot'
  const [form, setForm] = useState({ id: '', username: '', email: '', pass: '', conf: '' })
  const [remember, setRemember] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isOpen) return
    const saved = encryptedGetItem('saafy_remembered_user', '')
    setForm((f) => ({ ...f, id: f.id || saved || '' }))
  }, [isOpen])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const switchMode = (m) => { setMode(m); setError('') }
  const pw = strength(form.pass)

  const finish = (user, message) => {
    encryptedSetItem('saafy_user', user)
    onLoginSuccess(user)
    toast.success(message)
    setForm({ id: '', username: '', email: '', pass: '', conf: '' })
    onClose()
  }

  const login = async (e) => {
    e.preventDefault()
    if (!form.id || !form.pass) return setError('Enter your username or email and password.')
    setBusy(true); setError('')
    try {
      const r = await loginUser(form.id.trim(), form.pass)
      if (r.success) {
        if (remember) encryptedSetItem('saafy_remembered_user', form.id.trim())
        finish(r.user, `Welcome back, ${r.user.displayName || r.user.username}`)
      } else setError(r.error || 'Incorrect username or password.')
    } catch { setError('Could not reach the server. Try again.') } finally { setBusy(false) }
  }

  const register = async (e) => {
    e.preventDefault()
    if (!form.username || !form.email || !form.pass) return setError('Please fill in every field.')
    if (!EMAIL_RE.test(form.email)) return setError('Enter a valid email address.')
    if (form.pass.length < 6) return setError('Password must be at least 6 characters.')
    if (form.pass !== form.conf) return setError("Passwords don't match.")
    setBusy(true); setError('')
    try {
      const r = await registerUser(form.username.trim(), form.email.trim(), form.pass)
      if (!r.success) return setError(r.error || 'Could not create your account.')
      const lr = await loginUser(form.username.trim(), form.pass)
      if (lr.success) {
        finish(lr.user, 'Account created. Welcome to Saafy!')
        window.dispatchEvent(new Event('saafy-new-account'))
      }
      else { toast.success('Account created. Please sign in.'); switchMode('login') }
    } catch { setError('Could not reach the server. Try again.') } finally { setBusy(false) }
  }

  const title = mode === 'register' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : 'Welcome back'

  return (
    <Modal open={isOpen} onClose={onClose} title={title} size="xl" bare>
      <div className="grid min-h-0 overflow-y-auto md:grid-cols-[1.05fr_1fr]">
        {/* Visual side */}
        <div className="relative hidden overflow-hidden md:block" aria-hidden="true">
          <div className="absolute inset-0 grid grid-cols-3 gap-1.5 p-1.5 [transform:rotate(-8deg)_scale(1.35)]">
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className="aspect-square overflow-hidden rounded-sf-md bg-sf-surface-2">
                {art[i] && <img src={art[i]} alt="" loading="lazy" className="size-full object-cover " />}
              </div>
            ))}
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/10" />
          <div className="absolute inset-x-0 bottom-0 p-8 text-white">
            <AudioLines size={26} className="mb-4 text-sf-accent" />
            <p className="text-3xl font-bold leading-tight tracking-tighter">Every song you love,<br />in one place.</p>
            <ul className="mt-4 space-y-1.5 text-sm text-white/75">
              {['Sync playlists and likes across devices', 'Personal stats and recommendations', 'Lyrics, queue and studio EQ'].map((t) => (
                <li key={t} className="flex items-center gap-2"><Check size={15} className="text-white/60" /> {t}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Form side */}
        <div className="flex flex-col justify-center p-6 sm:p-9">
          <p className="text-3xl font-bold tracking-tighter text-sf-fg">{title}</p>
          <p className="mt-1 text-sm text-sf-fg-muted">
            {mode === 'register' ? 'Free forever. It takes a few seconds.' : mode === 'forgot' ? 'We can help you get back in.' : 'Sign in to continue listening.'}
          </p>

          {mode !== 'forgot' && (
            <div role="tablist" aria-label="Account" className="sf-segmented mt-6 grid grid-cols-2 rounded-full p-1">
              {[['login', 'Sign in'], ['register', 'Create account']].map(([m, label]) => (
                <button
                  key={m}
                  id={`${tabsId}-${m}`}
                  role="tab"
                  type="button"
                  aria-selected={mode === m}
                  onClick={() => switchMode(m)}
                  className={cn('h-9 rounded-full text-sm font-semibold cursor-pointer sf-transition', FOCUS_RING, mode === m ? 'text-sf-fg' : 'text-sf-fg-muted hover:text-sf-fg')}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {error && (
            <p role="alert" className="sf-alert sf-alert--danger mt-4 flex items-start gap-2 px-3 py-2.5 text-sm">
              <AlertCircle size={17} className="mt-0.5 shrink-0 text-sf-danger" aria-hidden="true" /> {error}
            </p>
          )}

          {mode === 'login' && (
            <form onSubmit={login} className="mt-5 space-y-4" noValidate>
              <Field label="Username or email" value={form.id} onChange={set('id')} autoComplete="username" required data-autofocus />
              <PasswordField label="Password" value={form.pass} onChange={set('pass')} autoComplete="current-password" />
              <div className="flex items-center justify-between text-sm">
                <label className="flex cursor-pointer items-center gap-2 text-sf-fg-muted">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-sf-accent" />
                  Remember me
                </label>
                <button type="button" onClick={() => switchMode('forgot')} className={cn('rounded font-semibold text-sf-accent cursor-pointer hover:underline', FOCUS_RING)}>
                  Forgot password?
                </button>
              </div>
              <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">Sign in</Button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={register} className="mt-5 space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Username" value={form.username} onChange={set('username')} autoComplete="username" maxLength={30} required data-autofocus />
                <Field label="Email" type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
              </div>
              <div>
                <PasswordField label="Password" value={form.pass} onChange={set('pass')} autoComplete="new-password" />
                {form.pass && (
                  <div className="mt-2 flex items-center gap-2" aria-live="polite">
                    <div className="flex flex-1 gap-1" aria-hidden="true">
                      {[1, 2, 3, 4].map((i) => (
                        <span key={i} className={cn('h-1 flex-1 rounded-full', i <= pw.score ? (pw.score <= 1 ? 'bg-rose-500' : pw.score === 2 ? 'bg-amber-400' : 'bg-emerald-400') : 'bg-sf-surface-3')} />
                      ))}
                    </div>
                    <span className="w-14 text-right text-xs font-semibold text-sf-fg-muted">{pw.label}</span>
                  </div>
                )}
              </div>
              <PasswordField label="Confirm password" value={form.conf} onChange={set('conf')} autoComplete="new-password" />
              <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">Create account</Button>
            </form>
          )}

          {mode === 'forgot' && (
            <div className="mt-6 space-y-4">
              <p className="flex items-start gap-2 rounded-sf-md bg-sf-surface-2 px-3 py-3 text-sm text-sf-fg-muted">
                <Info size={17} className="mt-0.5 shrink-0 text-sf-fg-muted" aria-hidden="true" />
                Password reset by email isn't available yet. If you've forgotten your password, contact the Saafy team to reset it.
              </p>
              <Button variant="secondary" size="lg" className="w-full" onClick={() => switchMode('login')}>Back to sign in</Button>
            </div>
          )}

        </div>
      </div>
    </Modal>
  )
}
