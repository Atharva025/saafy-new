import { useEffect, useState } from 'react'
import { AlertCircle, AtSign, Lock, Mail, ShieldCheck, User } from 'lucide-react'
import { Button, Modal, cn, FOCUS_RING } from '@/ui'
import { useToast } from '@/context/ToastContext'
import { registerUser, loginUser } from '@/lib/api'
import { encryptedSetItem, encryptedGetItem } from '@/lib/encryption'
import { Showcase } from './auth/Showcase'
import { WaveField } from './auth/WaveField'
import { SubmitButton } from './auth/SubmitButton'
import { useShowcase } from './auth/useShowcase'
import { AuthField } from './auth/AuthField'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const EMPTY = { id: '', username: '', email: '', pass: '', conf: '' }
const LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong']

function strength(p) {
  if (!p) return 0
  return [p.length >= 6, p.length >= 10, /[A-Z]/.test(p) && /[a-z]/.test(p), /[0-9]|[^A-Za-z0-9]/.test(p)].filter(Boolean).length
}

const link = cn('cursor-pointer rounded font-semibold text-white underline-offset-4 hover:text-sf-accent hover:underline', FOCUS_RING)

function Strength({ score }) {
  return (
    <div className="mt-2 flex items-center gap-3 px-1" aria-live="polite">
      <div className="flex flex-1 gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={cn('h-[3px] flex-1 rounded-full transition-colors', i > score ? 'bg-white/10' : score <= 1 ? 'bg-rose-400' : score === 2 ? 'bg-amber-300' : 'bg-emerald-400')} />
        ))}
      </div>
      <span className="text-[11px] font-semibold text-white/55">{LABELS[score] || 'Too short'}</span>
    </div>
  )
}

export default function AuthDialog({ isOpen, onClose, onLoginSuccess }) {
  const toast = useToast()
  const [mode, setMode] = useState('login') // 'login' | 'register' | 'forgot'
  const [form, setForm] = useState(EMPTY)
  const [remember, setRemember] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const showcase = useShowcase(isOpen)

  useEffect(() => {
    if (!isOpen) return
    const saved = encryptedGetItem('saafy_remembered_user', '')
    setForm((f) => ({ ...f, id: f.id || saved || '' }))
    setError('')
  }, [isOpen])

  const registering = mode === 'register'
  const score = strength(form.pass)
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const fail = (text) => { setError(text); setBusy(false) }
  const switchMode = (m) => { setMode(m); setError(''); setBusy(false) }

  const finish = (user, message) => {
    encryptedSetItem('saafy_user', user)
    onLoginSuccess(user)
    toast.success(message)
    setForm(EMPTY)
    setBusy(false)
    onClose()
  }

  const login = async () => {
    if (!form.id.trim() || !form.pass) return fail('Enter your username or email and password.')
    setBusy(true); setError('')
    try {
      const r = await loginUser(form.id.trim(), form.pass)
      if (!r.success) return fail(r.error || 'Incorrect username or password.')
      if (remember) encryptedSetItem('saafy_remembered_user', form.id.trim())
      finish(r.user, `Welcome back, ${r.user.displayName || r.user.username}`)
    } catch { fail('Could not reach the server. Try again.') }
  }

  const register = async () => {
    if (form.username.trim().length < 3) return fail('Username must be at least 3 characters.')
    if (!EMAIL_RE.test(form.email)) return fail('Enter a valid email address.')
    if (form.pass.length < 6) return fail('Password must be at least 6 characters.')
    if (form.pass !== form.conf) return fail('Passwords don’t match.')
    setBusy(true); setError('')
    try {
      const r = await registerUser(form.username.trim(), form.email.trim(), form.pass)
      if (!r.success) return fail(r.error || 'Could not create your account.')
      const lr = await loginUser(form.username.trim(), form.pass)
      if (!lr.success) { toast.success('Account created. Please sign in.'); return switchMode('login') }
      finish(lr.user, 'Account created. Welcome to Saafy!')
      window.dispatchEvent(new Event('saafy-new-account'))
    } catch { fail('Could not reach the server. Try again.') }
  }

  const submit = (e) => {
    e.preventDefault()
    if (!busy) (registering ? register : login)()
  }

  const title = registering ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : 'Welcome back'
  const subtitle = registering ? 'Free, and it takes under a minute.' : mode === 'forgot' ? 'Here’s how to get back in.' : 'Sign in to pick up where you left off.'

  return (
    <Modal open={isOpen} onClose={onClose} title={title} size="full" bare>
      <div className="relative min-h-0 flex-1 overflow-hidden bg-[#07070b] text-white">
        {isOpen && <WaveField />}
        <div className="sf-scroll relative h-full overflow-y-auto">
          <div className="grid min-h-full place-items-center px-4 py-16 md:py-6">
            <div className="grid w-full max-w-md overflow-hidden rounded-[1.9rem] border border-white/10 bg-[#101014]/[0.85] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl animate-[sf-rise_var(--sf-dur-3)_var(--sf-ease)] md:min-h-[35.5rem] md:max-w-[54rem] md:grid-cols-2 land:min-h-0 land:!max-w-md land:!grid-cols-1">
              <Showcase songs={showcase.songs} index={showcase.index} onPick={showcase.setIndex} />

              <div className="flex flex-col px-6 py-7 sm:px-10 md:py-8">
                <div className="flex flex-1 flex-col justify-center">
                <p className="text-[1.75rem] font-bold leading-tight tracking-tight">{title}</p>
                <p className="mt-2 text-sm text-white/60">{subtitle}</p>

                {error && (
                  <p role="alert" className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                    <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" /> {error}
                  </p>
                )}

                {mode === 'forgot' ? (
                  <>
                    <p className="mt-6 text-sm leading-relaxed text-white/65">Reset by email isn’t available yet. Contact the Saafy team and they’ll reset it for you.</p>
                    <Button variant="secondary" size="lg" className="mt-6 !h-13 w-full !rounded-2xl !border-white/10 !bg-white/[0.06] !text-white" onClick={() => switchMode('login')}>Back to sign in</Button>
                  </>
                ) : (
                  <>
                    <form key={mode} onSubmit={submit} noValidate className={cn('space-y-3', registering ? 'mt-5' : 'mt-7')}>
                      {registering ? (
                        <>
                          <AuthField label="Username" icon={User} value={form.username} onChange={set('username')} autoComplete="username" maxLength={30} data-autofocus />
                          <AuthField label="Email" icon={Mail} type="email" value={form.email} onChange={set('email')} autoComplete="email" />
                          <AuthField label="Password" icon={Lock} type="password" value={form.pass} onChange={set('pass')} autoComplete="new-password" hint={form.pass && <Strength score={score} />} />
                          <AuthField label="Confirm password" icon={ShieldCheck} type="password" value={form.conf} onChange={set('conf')} autoComplete="new-password" />
                        </>
                      ) : (
                        <>
                          <AuthField label="Username or email" icon={AtSign} value={form.id} onChange={set('id')} autoComplete="username" data-autofocus />
                          <AuthField label="Password" icon={Lock} type="password" value={form.pass} onChange={set('pass')} autoComplete="current-password" />
                          <div className="flex items-center justify-between px-1 pt-1.5 text-[13px]">
                            <label className="flex cursor-pointer items-center gap-2 text-white/60">
                              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-sf-accent" />
                              Remember me
                            </label>
                            <button type="button" onClick={() => switchMode('forgot')} className={link}>Forgot password?</button>
                          </div>
                        </>
                      )}
                      <SubmitButton busy={busy} busyText={registering ? 'Creating account…' : 'Signing in…'}>{registering ? 'Create account' : 'Sign in'}</SubmitButton>
                    </form>
                    <p className="mt-6 text-center text-[13px] text-white/55">
                      {registering ? 'Already have an account? ' : 'New to Saafy? '}
                      <button type="button" onClick={() => switchMode(registering ? 'login' : 'register')} className={link}>{registering ? 'Sign in' : 'Create one'}</button>
                    </p>
                  </>
                )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  )
}
