/* eslint-disable no-unused-vars */
import { useState, useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { registerUser, loginUser, searchSongs } from '@/lib/api'
import { encryptedSetItem, encryptedGetItem } from '@/lib/encryption'
import {
  Eye, EyeOff, Music2, X, ArrowRight, User, Mail, Lock,
  ShieldCheck, CheckCircle2, Sparkles, Check, KeyRound,
  Zap, Radio, Info, Headphones, Globe, Star
} from 'lucide-react'

// ─── Artwork queries ────────────────────────────────────────────────────────
const ARTWORK_QUERIES = [
  'Arijit Singh', 'Dua Lipa', 'AP Dhillon', 'Pritam', 'The Weeknd',
  'A.R. Rahman', 'Taylor Swift', 'Sidhu Moosewala', 'Ed Sheeran', 'Neha Kakkar',
]

// ─── Password strength ──────────────────────────────────────────────────────
function calcStrength(p) {
  if (!p) return { score: 0, label: '', color: 'transparent' }
  let s = 0
  if (p.length >= 6) s++
  if (p.length >= 10) s++
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++
  if (/[0-9]/.test(p) || /[^A-Za-z0-9]/.test(p)) s++
  const map = [null,
    { label: 'Weak',        color: '#ef4444' },
    { label: 'Fair',        color: '#f59e0b' },
    { label: 'Strong',      color: '#10b981' },
    { label: 'Unbreakable', color: '#6366f1' },
  ]
  return { score: s, ...(map[s] || { label: '', color: 'transparent' }) }
}

// ─── StrengthBar ────────────────────────────────────────────────────────────
function StrengthBar({ password, colors, fonts, isDark }) {
  const { score, label, color } = calcStrength(password)
  if (!password) return null
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
      style={{ marginBottom: 14, marginTop: -2 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ fontFamily: fonts.primary, fontSize: '0.67rem', color: colors.inkMuted, textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 600 }}>
          Password strength
        </span>
        <motion.span key={label} initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }}
          style={{ fontFamily: fonts.primary, fontSize: '0.7rem', color, fontWeight: 700 }}>
          {label}
        </motion.span>
      </div>
      <div style={{ display: 'flex', gap: 4, height: 3, borderRadius: 2 }}>
        {[1, 2, 3, 4].map(i => (
          <motion.div key={i}
            initial={{ scaleX: 0 }} animate={{ scaleX: i <= score ? 1 : 0.04 }}
            transition={{ duration: 0.3, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }}
            style={{
              flex: 1, borderRadius: 2, transformOrigin: 'left',
              background: i <= score ? color : isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)',
              boxShadow: i <= score ? `0 0 6px ${color}88` : 'none',
            }} />
        ))}
      </div>
    </motion.div>
  )
}

// ─── Floating Input ─────────────────────────────────────────────────────────
function Input({ id, label, type = 'text', value, onChange, accent, colors, fonts, isDark, icon: Icon, valid = false, autoFocus = false }) {
  const [focused, setFocused] = useState(false)
  const [show, setShow] = useState(false)
  const isPw = type === 'password'
  const raised = focused || (value && value.length > 0)

  return (
    <div style={{ position: 'relative', marginBottom: 16 }}>
      <motion.div
        animate={{ boxShadow: focused ? `0 0 0 3px ${accent}28, 0 6px 20px ${accent}18` : 'none' }}
        transition={{ duration: 0.18 }}
        style={{
          position: 'relative',
          width: '100%',
          height: 56,
          display: 'flex',
          alignItems: 'center',
          borderRadius: 14,
          border: `1.5px solid ${focused ? accent : isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
          background: focused
            ? (isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,1)')
            : (isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.025)'),
          transition: 'border-color 0.18s ease, background 0.18s ease',
          boxSizing: 'border-box',
          backdropFilter: focused ? 'blur(8px)' : 'none',
        }}
      >
        {Icon && (
          <div style={{
            position: 'absolute',
            left: 14,
            top: '50%',
            transform: 'translateY(-50%)',
            display: 'flex',
            alignItems: 'center',
            color: focused ? accent : colors.inkMuted,
            transition: 'color 0.18s ease',
            pointerEvents: 'none',
            zIndex: 3,
          }}>
            <Icon size={18} strokeWidth={focused ? 2.2 : 1.8} />
          </div>
        )}

        <label htmlFor={id} style={{
          position: 'absolute',
          left: Icon ? 44 : 16,
          top: raised ? 8 : 17,
          fontSize: raised ? '0.64rem' : '0.88rem',
          fontFamily: fonts.primary,
          fontWeight: raised ? 700 : 400,
          color: focused ? accent : colors.inkMuted,
          pointerEvents: 'none',
          transition: 'all 0.18s cubic-bezier(0.16,1,0.3,1)',
          letterSpacing: raised ? '0.06em' : '-0.01em',
          textTransform: raised ? 'uppercase' : 'none',
          zIndex: 2,
        }}>{label}</label>

        <input id={id}
          type={isPw && !show ? 'password' : 'text'}
          value={value} onChange={onChange}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          autoFocus={autoFocus} autoComplete={isPw ? 'current-password' : 'off'}
          style={{
            width: '100%',
            height: '100%',
            paddingTop: raised ? 18 : 0,
            paddingBottom: raised ? 2 : 0,
            paddingLeft: Icon ? 44 : 16,
            paddingRight: isPw ? 44 : valid && value ? 40 : 16,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            fontFamily: fonts.primary,
            fontSize: '0.94rem',
            fontWeight: 500,
            color: colors.ink,
            boxSizing: 'border-box',
            zIndex: 1,
          }} />

        <div style={{
          position: 'absolute',
          right: 12,
          top: '50%',
          transform: 'translateY(-50%)',
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          zIndex: 3,
        }}>
          {valid && !isPw && value && (
            <motion.div initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
              style={{ color: '#10b981', display: 'flex' }}>
              <CheckCircle2 size={16} />
            </motion.div>
          )}
          {isPw && (
            <button type="button" onClick={() => setShow(v => !v)}
              style={{
                background: 'none', border: 'none', color: show ? accent : colors.inkMuted,
                cursor: 'pointer', padding: 6, borderRadius: 8, display: 'flex', alignItems: 'center',
                transition: 'color 0.15s, background 0.15s',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)' }}
              onMouseLeave={e => { e.currentTarget.style.background = 'none' }}
            >
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  )
}

// ─── Main Component ─────────────────────────────────────────────────────────
export default function UserAuthModal({ isOpen, onClose, onLoginSuccess }) {
  const { colors, fonts, isDark } = useTheme()
  const toast = useToast()
  const accent = colors.accent

  const [tab, setTab] = useState('login')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [artworks, setArtworks] = useState([])
  const [artLoaded, setArtLoaded] = useState({})

  // Login fields
  const [eou, setEou] = useState('')
  const [remember, setRemember] = useState(true)

  // Register fields
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')

  // Shared
  const [pass, setPass] = useState('')
  const [conf, setConf] = useState('')

  // Forgot password
  const [showForgot, setShowForgot] = useState(false)
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotSent, setForgotSent] = useState(false)

  const canvasRef = useRef(null)
  const rafRef = useRef(null)
  const tRef = useRef(0)
  const particlesRef = useRef([])

  // Prefill remembered username
  useEffect(() => {
    if (!isOpen) return
    const saved = encryptedGetItem('saafy_remembered_user', '')
    if (saved) setEou(saved)
  }, [isOpen])

  // Load artworks
  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    ;(async () => {
      const qs = Array.from({ length: 3 }, () => ARTWORK_QUERIES[Math.floor(Math.random() * ARTWORK_QUERIES.length)])
      const results = await Promise.allSettled(qs.map(q => searchSongs(q, 0, 12)))
      if (cancelled) return
      const imgs = []
      results.forEach(r => {
        if (r.status === 'fulfilled' && r.value?.data?.results) {
          r.value.data.results.forEach(s => {
            const u = s.image?.[2]?.link || s.image?.[1]?.link || ''
            if (u && !imgs.includes(u)) imgs.push(u)
          })
        }
      })
      for (let i = imgs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [imgs[i], imgs[j]] = [imgs[j], imgs[i]]
      }
      setArtworks(imgs.slice(0, 30))
    })()
    return () => { cancelled = true }
  }, [isOpen])

  // Canvas waveform + particles
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !isOpen) return
    const ctx = canvas.getContext('2d')
    const dpr = window.devicePixelRatio || 1
    const resize = () => {
      canvas.width = canvas.offsetWidth * dpr
      canvas.height = canvas.offsetHeight * dpr
      ctx.scale(dpr, dpr)
    }
    resize()
    window.addEventListener('resize', resize)

    particlesRef.current = Array.from({ length: 18 }, () => ({
      x: Math.random(), y: Math.random(),
      vx: (Math.random() - 0.5) * 0.0003,
      vy: (Math.random() - 0.5) * 0.0003,
      r: Math.random() * 1.5 + 0.5,
      alpha: Math.random() * 0.35 + 0.1,
    }))

    const draw = () => {
      const W = canvas.offsetWidth, H = canvas.offsetHeight
      ctx.clearRect(0, 0, W, H)

      const wave = (amp, freq, phase, alpha, lw) => {
        const g = ctx.createLinearGradient(0, 0, W, 0)
        const hex = Math.round(alpha * 255).toString(16).padStart(2, '0')
        g.addColorStop(0, 'transparent')
        g.addColorStop(0.15, `${accent}${hex}`)
        g.addColorStop(0.85, `${accent}${hex}`)
        g.addColorStop(1, 'transparent')
        ctx.beginPath()
        ctx.strokeStyle = g
        ctx.lineWidth = lw
        ctx.lineCap = 'round'
        for (let x = 0; x <= W; x++) {
          const y = H * 0.5 + amp * Math.sin((x / W) * Math.PI * freq + tRef.current + phase)
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      wave(14, 3.2, 0, 0.7, 2.2)
      wave(8, 5.8, Math.PI / 2.8, 0.35, 1.3)
      wave(20, 2, Math.PI / 1.4, 0.18, 2.8)
      wave(5, 8, Math.PI, 0.15, 0.9)

      particlesRef.current.forEach(p => {
        p.x += p.vx; p.y += p.vy
        if (p.x < 0) p.x = 1; if (p.x > 1) p.x = 0
        if (p.y < 0) p.y = 1; if (p.y > 1) p.y = 0
        ctx.beginPath()
        ctx.arc(p.x * W, p.y * H, p.r, 0, Math.PI * 2)
        ctx.fillStyle = `${accent}${Math.round(p.alpha * 255).toString(16).padStart(2, '0')}`
        ctx.fill()
      })

      tRef.current += 0.013
      rafRef.current = requestAnimationFrame(draw)
    }
    draw()
    return () => {
      cancelAnimationFrame(rafRef.current)
      window.removeEventListener('resize', resize)
    }
  }, [isOpen, accent])

  if (!isOpen) return null

  const resetForm = () => { setUsername(''); setEmail(''); setPass(''); setConf(''); setError('') }
  const switchTab = t => { setTab(t); setError(''); resetForm() }

  const onLogin = async e => {
    e.preventDefault()
    if (!eou || !pass) { setError('Please fill in all fields'); return }
    setLoading(true); setError('')
    try {
      const r = await loginUser(eou, pass)
      if (r.success) {
        if (remember) encryptedSetItem('saafy_remembered_user', eou)
        toast.success(`Welcome back, ${r.user.username}!`)
        encryptedSetItem('saafy_user', r.user)
        onLoginSuccess(r.user); resetForm(); onClose()
      } else setError(r.error || 'Invalid credentials')
    } catch { setError('Connection error. Please try again.') }
    finally { setLoading(false) }
  }

  const onRegister = async e => {
    e.preventDefault()
    if (!username || !email || !pass || !conf) { setError('Please fill in all fields'); return }
    if (pass !== conf) { setError('Passwords do not match'); return }
    if (pass.length < 6) { setError('Password must be at least 6 characters'); return }
    setLoading(true); setError('')
    try {
      const r = await registerUser(username, email, pass)
      if (r.success) {
        toast.success('Account created! Welcome to Saafy.')
        const lr = await loginUser(username, pass)
        if (lr.success) { encryptedSetItem('saafy_user', lr.user); onLoginSuccess(lr.user) }
        resetForm(); onClose()
      } else setError(r.error || 'Registration failed')
    } catch { setError('Connection error. Please try again.') }
    finally { setLoading(false) }
  }

  const onForgotSubmit = e => {
    e.preventDefault()
    if (!forgotEmail) return
    setForgotSent(true)
    setTimeout(() => {
      toast.success('Reset link sent! Check your inbox.')
      setShowForgot(false); setForgotSent(false); setForgotEmail('')
    }, 1500)
  }

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

  const STYLES = `
    @keyframes auth-in {
      from { opacity: 0; transform: scale(0.97); }
      to   { opacity: 1; transform: scale(1); }
    }
    @keyframes auth-tile-fade {
      from { opacity: 0; transform: scale(1.08); }
      to   { opacity: 1; transform: scale(1); }
    }
    @keyframes auth-tile-drift {
      0%, 100% { transform: scale(1); }
      50%       { transform: scale(1.04); }
    }
    @keyframes auth-grain {
      0%   { transform: translate(0, 0); }
      25%  { transform: translate(-3px, 2px); }
      50%  { transform: translate(2px, -3px); }
      75%  { transform: translate(3px, 2px); }
      100% { transform: translate(0, 0); }
    }
    @keyframes auth-shimmer {
      from { transform: translateX(-110%); }
      to   { transform: translateX(110%); }
    }
    @keyframes auth-pulse-bar {
      0%, 100% { height: 4px; }
      50%       { height: 18px; }
    }
    @keyframes auth-logo-float {
      0%, 100% { transform: translateY(0px); }
      50%       { transform: translateY(-6px); }
    }
    @keyframes auth-dot-pulse {
      0%, 100% { box-shadow: 0 0 8px ${accent}; opacity: 0.8; }
      50%       { box-shadow: 0 0 18px ${accent}, 0 0 32px ${accent}44; opacity: 1; }
    }

    /* ── Stage ── */
    .auth-stage {
      position: fixed; inset: 0; z-index: 1200;
      display: flex; overflow: hidden;
      background: ${isDark ? '#0e0c0b' : '#fdfbf9'};
      animation: auth-in 0.38s cubic-bezier(0.16, 1, 0.3, 1) both;
    }

    /* ── Left mosaic side ── */
    .auth-left {
      position: relative; flex: 0 0 56%; overflow: hidden;
    }
    @media (max-width: 860px) { .auth-left { display: none; } }

    .auth-grid {
      position: absolute; inset: -4px;
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      grid-template-rows: repeat(6, 1fr);
      gap: 3px;
    }
    .auth-tile {
      overflow: hidden;
      background: ${isDark ? '#1a1410' : '#e8e0d0'};
      animation: auth-tile-fade 0.5s ease-out both, auth-tile-drift 20s ease-in-out infinite;
    }
    .auth-tile img {
      width: 100%; height: 100%; object-fit: cover; display: block;
      transition: transform 0.55s ease, filter 0.4s ease;
    }
    .auth-tile:hover img { transform: scale(1.1); filter: brightness(1.12) saturate(1.15); }

    .auth-overlay {
      position: absolute; inset: 0; pointer-events: none; z-index: 2;
      background:
        linear-gradient(to right, transparent 48%, ${isDark ? '#0e0c0b' : '#fdfbf9'} 100%),
        linear-gradient(to bottom, ${isDark ? 'rgba(14,12,11,0.55)' : 'rgba(253,251,249,0.45)'} 0%, transparent 28%, transparent 68%, ${isDark ? '#0e0c0b' : '#fdfbf9'} 100%),
        radial-gradient(ellipse at 22% 42%, ${accent}${isDark ? '2c' : '1c'} 0%, transparent 58%);
      transition: background 300ms;
    }
    .auth-grain {
      position: absolute; inset: -12%; width: 124%; height: 124%;
      background: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E");
      opacity: 0.038; pointer-events: none; z-index: 3;
      animation: auth-grain 8s steps(8) infinite;
    }
    .auth-left-content {
      position: absolute; inset: 0; z-index: 4;
      display: flex; flex-direction: column; justify-content: space-between;
      padding: 40px 52px;
    }

    /* Logo */
    .auth-logo { display: flex; align-items: center; gap: 12px; }
    .auth-logo-icon {
      width: 42px; height: 42px; border-radius: 12px;
      background: linear-gradient(135deg, ${accent} 0%, ${colors.accentHover || accent} 100%);
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 6px 22px ${accent}66;
      animation: auth-logo-float 4.5s ease-in-out infinite;
    }
    .auth-logo-name {
      font-family: ${fonts.display}; font-size: 1.2rem; font-weight: 800;
      color: #fff; letter-spacing: -0.025em;
    }
    .auth-logo-badge {
      font-family: ${fonts.primary}; font-size: 0.59rem; font-weight: 700;
      padding: 3px 9px; border-radius: 20px;
      background: rgba(255, 255, 255, 0.14); backdrop-filter: blur(6px);
      color: #fff; letter-spacing: 0.1em; text-transform: uppercase;
    }

    /* Bottom section */
    .auth-left-footer { display: flex; flex-direction: column; gap: 22px; }

    .auth-glass-card {
      background: ${isDark ? 'rgba(14,12,11,0.55)' : 'rgba(255,255,255,0.32)'};
      backdrop-filter: blur(40px) saturate(190%);
      -webkit-backdrop-filter: blur(40px) saturate(190%);
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.65)'};
      border-radius: 22px; padding: 24px 28px; width: fit-content; max-width: 88%;
      box-shadow: 0 20px 56px rgba(0, 0, 0, 0.32), inset 0 1.5px 0 rgba(255, 255, 255, 0.28), inset 0 -1px 0 rgba(0,0,0,0.15);
    }
    .auth-tagline {
      font-family: ${fonts.display};
      font-size: clamp(1.55rem, 2.7vw, 2.35rem);
      font-weight: 800; color: #fff; letter-spacing: -0.035em;
      line-height: 1.13; margin: 0;
    }
    .auth-tagline em {
      font-style: normal;
      background: linear-gradient(135deg, #fff 20%, ${accent} 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }

    .auth-wave-section { display: flex; flex-direction: column; gap: 8px; }
    .auth-wave-label {
      font-family: ${fonts.primary}; font-size: 0.62rem; font-weight: 700;
      letter-spacing: 0.14em; text-transform: uppercase; color: rgba(255,255,255,0.38);
      display: flex; align-items: center; gap: 8px;
    }
    .auth-wave-dot {
      width: 7px; height: 7px; border-radius: 50%;
      background: ${accent}; display: inline-block;
      animation: auth-dot-pulse 2.4s ease-in-out infinite;
    }
    .auth-canvas-wrap { width: 100%; height: 60px; }

    .auth-pills { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
    .auth-pill {
      display: flex; align-items: center; gap: 5px;
      font-family: ${fonts.primary}; font-size: 0.69rem; font-weight: 600;
      color: rgba(255,255,255,0.72);
      background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.12);
      backdrop-filter: blur(8px); padding: 5px 12px; border-radius: 20px;
      transition: all 0.2s;
    }
    .auth-pill:hover { background: rgba(255,255,255,0.15); color: #fff; transform: translateY(-1px); }

    /* ── Right side ── */
    .auth-right {
      flex: 1; position: relative;
      background: ${isDark ? '#141210' : '#f4f1eb'};
      overflow-y: auto; scrollbar-width: none; -ms-overflow-style: none;
      transition: background 300ms;
    }
    .auth-right::-webkit-scrollbar { display: none; }
    @media (max-width: 860px) {
      .auth-right { background: ${isDark ? '#0e0c0b' : '#fdfbf9'}; }
      .auth-right::before {
        content: ''; position: fixed; inset: 0; z-index: -1;
        background: ${isDark
          ? 'radial-gradient(ellipse at 50% 0%, #1e1a17 0%, #0e0c0b 70%)'
          : 'radial-gradient(ellipse at 50% 0%, #f0ece2 0%, #fdfbf9 70%)'};
      }
    }

    .auth-right-inner {
      width: 100%; min-height: 100%;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 64px 28px 44px; box-sizing: border-box;
    }
    @media (max-width: 480px) { .auth-right-inner { padding: 72px 16px 44px; } }

    .auth-glow {
      position: absolute; width: 600px; height: 600px; border-radius: 50%;
      background: radial-gradient(circle, ${accent}${isDark ? '14' : '09'} 0%, transparent 68%);
      top: 50%; left: 50%; transform: translate(-50%, -50%); pointer-events: none;
    }

    /* Close */
    .auth-close {
      position: absolute; top: 24px; right: 24px; z-index: 1300;
      width: 40px; height: 40px; border-radius: 50%;
      background: ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'};
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.09)'};
      color: ${isDark ? 'rgba(255,255,255,0.82)' : colors.ink};
      display: flex; align-items: center; justify-content: center; cursor: pointer;
      backdrop-filter: blur(12px); transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    .auth-close:hover { background: ${isDark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.1)'}; transform: scale(1.12); }
    .auth-card {
      width: 100%; max-width: 415px; position: relative; z-index: 2;
      border-radius: 28px; padding: 34px 32px;
      background: ${isDark ? 'rgba(24, 20, 18, 0.92)' : 'rgba(255, 253, 250, 0.96)'};
      backdrop-filter: blur(32px) saturate(180%);
      -webkit-backdrop-filter: blur(32px) saturate(180%);
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.9)'};
      box-shadow: ${isDark
        ? '0 32px 80px rgba(0,0,0,0.65), 0 12px 40px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.1)'
        : '0 24px 64px rgba(26,22,20,0.12), 0 8px 28px rgba(26,22,20,0.08), inset 0 1px 0 #ffffff'};
    }
    @media (max-width: 480px) { .auth-card { padding: 26px 20px; border-radius: 22px; } }

    /* Mobile logo */
    .auth-mob-logo { display: none; align-items: center; gap: 10px; margin-bottom: 24px; }
    @media (max-width: 860px) { .auth-mob-logo { display: flex; } }
    .auth-mob-logo-icon {
      width: 36px; height: 36px; border-radius: 10px; background: ${accent};
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 4px 14px ${accent}44;
    }
    .auth-mob-logo-name {
      font-family: ${fonts.display}; font-size: 1.1rem; font-weight: 800;
      color: ${colors.ink}; letter-spacing: -0.025em;
    }

    /* Heading */
    .auth-heading {
      font-family: ${fonts.display}; font-size: 1.85rem; font-weight: 800;
      color: ${colors.ink}; letter-spacing: -0.035em; margin: 0 0 7px; line-height: 1.15;
    }
    .auth-sub {
      font-family: ${fonts.primary}; font-size: 0.84rem; color: ${colors.inkMuted};
      line-height: 1.5; margin: 0 0 24px;
    }

    /* Tabs */
    .auth-tabs {
      display: flex; border-radius: 14px; padding: 4px; margin-bottom: 24px;
      background: ${isDark ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.05)'};
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'};
      box-shadow: ${isDark ? 'inset 0 3px 10px rgba(0,0,0,0.4)' : 'inset 0 2px 6px rgba(0,0,0,0.06)'};
    }
    .auth-tab {
      flex: 1; padding: 10px 14px; border-radius: 10px; border: none; background: transparent;
      font-family: ${fonts.primary}; font-weight: 700; font-size: 0.85rem;
      cursor: pointer; color: ${colors.inkMuted}; transition: color 0.18s;
      position: relative; z-index: 1;
      display: flex; align-items: center; justify-content: center; gap: 6px;
    }
    .auth-tab.on { color: ${colors.ink}; }

    /* Error */
    .auth-err {
      background: ${isDark ? 'rgba(239,68,68,0.1)' : 'rgba(239,68,68,0.07)'};
      border: 1px solid ${isDark ? 'rgba(239,68,68,0.22)' : 'rgba(239,68,68,0.16)'};
      border-radius: 11px; padding: 11px 15px;
      color: ${isDark ? '#f87171' : '#dc2626'};
      font-family: ${fonts.primary}; font-size: 0.81rem; font-weight: 500;
      margin-bottom: 18px; display: flex; align-items: center; gap: 9px;
    }

    /* Options */
    .auth-opts { display: flex; justify-content: space-between; align-items: center; margin: 4px 0 16px; }
    .auth-check { display: flex; align-items: center; gap: 8px; cursor: pointer; user-select: none; }
    .auth-check-box {
      width: 17px; height: 17px; border-radius: 5px;
      border: 1.5px solid ${isDark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.2)'};
      display: flex; align-items: center; justify-content: center;
      transition: all 0.15s; background: transparent;
    }
    .auth-check-box.on { background: ${accent}; border-color: ${accent}; color: #fff; }
    .auth-check-lbl { font-family: ${fonts.primary}; font-size: 0.78rem; color: ${colors.inkMuted}; transition: color 0.15s; }
    .auth-check:hover .auth-check-lbl { color: ${colors.ink}; }
    .auth-link {
      background: none; border: none; font-family: ${fonts.primary}; font-size: 0.78rem;
      color: ${accent}; font-weight: 600; cursor: pointer; padding: 2px 4px;
      border-radius: 4px; transition: opacity 0.15s;
    }
    .auth-link:hover { opacity: 0.75; text-decoration: underline; }

    /* Req pills */
    .auth-reqs { display: flex; flex-wrap: wrap; gap: 5px; margin: 5px 0 14px; }
    .auth-req {
      display: flex; align-items: center; gap: 4px;
      font-family: ${fonts.primary}; font-size: 0.67rem; font-weight: 600;
      padding: 3px 9px; border-radius: 7px; transition: all 0.2s;
      background: ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)'};
      color: ${colors.inkMuted};
    }
    .auth-req.ok {
      background: ${isDark ? 'rgba(16,185,129,0.14)' : 'rgba(16,185,129,0.1)'};
      color: #10b981;
    }

    /* CTA Button */
    .auth-btn {
      width: 100%; height: 50px; border-radius: 13px; border: none; cursor: pointer;
      background: linear-gradient(135deg, ${accent} 0%, ${colors.accentHover || accent} 100%) !important;
      color: #fff !important;
      font-family: ${fonts.primary}; font-size: 0.92rem; font-weight: 700;
      display: flex; align-items: center; justify-content: center; gap: 9px;
      margin-top: 12px; position: relative; overflow: hidden;
      box-shadow: 0 7px 22px ${accent}44, inset 0 1px 0 rgba(255,255,255,0.28);
      transition: transform 0.15s, box-shadow 0.15s;
    }
    .auth-btn:hover:not(:disabled) {
      transform: translateY(-1.5px);
      box-shadow: 0 10px 28px ${accent}66, inset 0 1px 0 rgba(255,255,255,0.3);
    }
    .auth-btn:active:not(:disabled) { transform: translateY(1px); box-shadow: 0 4px 12px ${accent}44; }
    .auth-btn::before {
      content: ''; position: absolute; inset: 0;
      background: linear-gradient(90deg, transparent, rgba(255,255,255,0.18), transparent);
      transform: translateX(-110%);
    }
    .auth-btn:hover::before { animation: auth-shimmer 1.4s ease infinite; }
    .auth-btn:disabled { opacity: 0.62; cursor: not-allowed; }

    /* Loader */
    .auth-loader { display: flex; align-items: center; gap: 3.5px; height: 20px; }
    .auth-loader div { width: 3.5px; border-radius: 2px; background: #fff; animation: auth-pulse-bar 0.9s ease-in-out infinite; }
    .auth-loader div:nth-child(2) { animation-delay: 0.15s; }
    .auth-loader div:nth-child(3) { animation-delay: 0.3s; }
    .auth-loader div:nth-child(4) { animation-delay: 0.45s; }

    /* Divider */
    .auth-divider { display: flex; align-items: center; gap: 12px; margin: 20px 0 16px; }
    .auth-divider-line { flex: 1; height: 1px; background: ${isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)'}; }
    .auth-divider-text {
      font-family: ${fonts.primary}; font-size: 0.68rem; font-weight: 600;
      color: ${colors.inkMuted}; text-transform: uppercase; letter-spacing: 0.08em; white-space: nowrap;
    }

    /* Stats */
    .auth-stats { display: flex; align-items: center; }
    .auth-stat { flex: 1; text-align: center; }
    .auth-stat-n { font-family: ${fonts.display}; font-size: 1.05rem; font-weight: 800; color: ${colors.ink}; letter-spacing: -0.02em; }
    .auth-stat-l { font-family: ${fonts.primary}; font-size: 0.6rem; font-weight: 700; color: ${colors.inkMuted}; text-transform: uppercase; letter-spacing: 0.08em; margin-top: 2px; }
    .auth-stat-sep { width: 1px; height: 26px; background: ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}; }

    /* Footer */
    .auth-footer { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 16px; }
    .auth-guest-btn {
      background: none; border: none; font-family: ${fonts.primary}; font-size: 0.78rem; font-weight: 600;
      color: ${colors.inkMuted}; cursor: pointer;
      display: flex; align-items: center; gap: 5px; transition: color 0.15s; padding: 4px 8px;
    }
    .auth-guest-btn:hover { color: ${colors.ink}; }

    /* Forgot modal */
    .auth-forgot-bg {
      position: fixed; inset: 0; z-index: 1500;
      background: rgba(0, 0, 0, 0.72); backdrop-filter: blur(10px);
      display: flex; align-items: center; justify-content: center; padding: 16px;
    }
    .auth-forgot-box {
      width: 100%; max-width: 375px;
      background: ${colors.paperDark}; border-radius: 22px; padding: 26px;
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.09)'};
      box-shadow: 0 28px 70px rgba(0, 0, 0, 0.45);
    }
  `

  return (
    <>
      <style>{STYLES}</style>

      <div className="auth-stage">

        {/* ─── LEFT: Mosaic backdrop ─── */}
        <div className="auth-left">
          <div className="auth-grid">
            {Array.from({ length: 30 }).map((_, i) => (
              <div key={i} className="auth-tile"
                style={{ animationDelay: `${(i * 0.04).toFixed(2)}s, ${(i * 0.6).toFixed(1)}s` }}>
                {artworks[i] && (
                  <img src={artworks[i]} alt="" loading="lazy" draggable={false}
                    onLoad={() => setArtLoaded(p => ({ ...p, [i]: true }))}
                    style={{ opacity: artLoaded[i] ? 1 : 0, transition: 'opacity 0.45s ease' }} />
                )}
              </div>
            ))}
          </div>
          <div className="auth-overlay" />
          <div className="auth-grain" />
          <div className="auth-left-content">
            {/* Logo */}
            <div className="auth-logo">
              <div className="auth-logo-icon"><Music2 size={20} color="#fff" /></div>
              <span className="auth-logo-name">Saafy</span>
              <span className="auth-logo-badge">Studio</span>
            </div>

            {/* Bottom: tagline + waveform + pills */}
            <div className="auth-left-footer">
              <motion.div className="auth-glass-card"
                initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.22, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
                <h2 className="auth-tagline">
                  Every beat.<br />
                  Every <em>language.</em><br />
                  One place.
                </h2>
              </motion.div>
              <div className="auth-wave-section">
                <div className="auth-wave-label">
                  <span className="auth-wave-dot" />
                  Live audio engine active
                </div>
                <div className="auth-canvas-wrap">
                  <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
                </div>
                <div className="auth-pills">
                  <div className="auth-pill"><Headphones size={12} />Hi-Fi 320kbps</div>
                  <div className="auth-pill"><Globe size={12} />8 Languages</div>
                  <div className="auth-pill"><Star size={12} />1.2M+ Tracks</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ─── RIGHT: Auth form ─── */}
        <div className="auth-right">
          <button className="auth-close" onClick={onClose} aria-label="Close auth">
            <X size={17} />
          </button>
          <div className="auth-right-inner">
            <div className="auth-glow" />
            <div className="auth-card">

              {/* Mobile logo */}
              <div className="auth-mob-logo">
                <div className="auth-mob-logo-icon"><Music2 size={17} color="#fff" /></div>
                <span className="auth-mob-logo-name">Saafy Music</span>
              </div>

              {/* Animated heading */}
              <motion.div key={tab + '-head'}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}>
                <h1 className="auth-heading">
                  {tab === 'login' ? 'Welcome back.' : 'Create account.'}
                </h1>
                <p className="auth-sub">
                  {tab === 'login'
                    ? 'Sign in to access your playlists and listening history.'
                    : 'Join Saafy — free, forever. No credit card required.'}
                </p>
              </motion.div>

              {/* Tab switcher */}
              <div className="auth-tabs" role="tablist">
                {[
                  ['login', <User key="u" size={14} />, 'Sign In'],
                  ['register', <Sparkles key="s" size={14} />, 'Register'],
                ].map(([t, icon, label]) => (
                  <button key={t} role="tab" aria-selected={tab === t}
                    className={`auth-tab ${tab === t ? 'on' : ''}`}
                    onClick={() => switchTab(t)}>
                    {tab === t && (
                      <motion.div layoutId="auth-tab-bg"
                        style={{
                          position: 'absolute', inset: 0, borderRadius: 10, zIndex: -1,
                          background: isDark ? 'rgba(255,255,255,0.11)' : '#fff',
                          boxShadow: isDark
                            ? '0 2px 10px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.1)'
                            : '0 2px 10px rgba(0,0,0,0.07)',
                        }}
                        transition={{ type: 'spring', stiffness: 460, damping: 34 }} />
                    )}
                    {icon}{label}
                  </button>
                ))}
              </div>

              {/* Error */}
              <AnimatePresence>
                {error && (
                  <motion.div className="auth-err"
                    initial={{ opacity: 0, y: -8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.97 }}
                    transition={{ duration: 0.2 }}>
                    <Info size={16} style={{ flexShrink: 0 }} />
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Forms */}
              <AnimatePresence mode="wait">
                {tab === 'login' ? (
                  <motion.form key="login" onSubmit={onLogin}
                    initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 18 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}>
                    <Input id="auth-login-eou" label="Username or Email" type="text"
                      icon={User} value={eou} onChange={e => setEou(e.target.value)}
                      valid={eou.length > 2}
                      accent={accent} colors={colors} fonts={fonts} isDark={isDark} autoFocus />
                    <Input id="auth-login-pw" label="Password" type="password"
                      icon={Lock} value={pass} onChange={e => setPass(e.target.value)}
                      accent={accent} colors={colors} fonts={fonts} isDark={isDark} />

                    <div className="auth-opts">
                      <div className="auth-check" onClick={() => setRemember(r => !r)}>
                        <div className={`auth-check-box ${remember ? 'on' : ''}`}>
                          {remember && <Check size={11} strokeWidth={3} />}
                        </div>
                        <span className="auth-check-lbl">Remember me</span>
                      </div>
                      <button type="button" className="auth-link" onClick={() => setShowForgot(true)}>
                        Forgot password?
                      </button>
                    </div>

                    <motion.button type="submit" className="auth-btn" disabled={loading} whileTap={{ scale: 0.98 }}>
                      {loading
                        ? <div className="auth-loader"><div /><div /><div /><div /></div>
                        : <><span>Sign In</span><ArrowRight size={17} /></>}
                    </motion.button>
                  </motion.form>
                ) : (
                  <motion.form key="register" onSubmit={onRegister}
                    initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -18 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}>
                    <Input id="auth-reg-user" label="Username" type="text"
                      icon={User} value={username} onChange={e => setUsername(e.target.value)}
                      valid={username.length >= 3}
                      accent={accent} colors={colors} fonts={fonts} isDark={isDark} autoFocus />
                    <Input id="auth-reg-email" label="Email Address" type="text"
                      icon={Mail} value={email} onChange={e => setEmail(e.target.value)}
                      valid={emailValid}
                      accent={accent} colors={colors} fonts={fonts} isDark={isDark} />
                    <Input id="auth-reg-pw" label="Password" type="password"
                      icon={Lock} value={pass} onChange={e => setPass(e.target.value)}
                      accent={accent} colors={colors} fonts={fonts} isDark={isDark} />

                    <AnimatePresence>
                      {pass && <StrengthBar password={pass} colors={colors} fonts={fonts} isDark={isDark} />}
                    </AnimatePresence>

                    <Input id="auth-reg-conf" label="Confirm Password" type="password"
                      icon={ShieldCheck} value={conf} onChange={e => setConf(e.target.value)}
                      valid={conf.length > 0 && conf === pass}
                      accent={accent} colors={colors} fonts={fonts} isDark={isDark} />

                    <div className="auth-reqs">
                      <div className={`auth-req ${pass.length >= 6 ? 'ok' : ''}`}>
                        {pass.length >= 6 && <Check size={10} />}
                        Min. 6 characters
                      </div>
                      <div className={`auth-req ${conf && conf === pass ? 'ok' : ''}`}>
                        {conf && conf === pass && <Check size={10} />}
                        Passwords match
                      </div>
                    </div>

                    <motion.button type="submit" className="auth-btn" disabled={loading} whileTap={{ scale: 0.98 }}>
                      {loading
                        ? <div className="auth-loader"><div /><div /><div /><div /></div>
                        : <><span>Create Free Account</span><ArrowRight size={17} /></>}
                    </motion.button>
                  </motion.form>
                )}
              </AnimatePresence>

              {/* Why Saafy stats */}
              <div className="auth-divider">
                <div className="auth-divider-line" />
                <span className="auth-divider-text">Why Saafy</span>
                <div className="auth-divider-line" />
              </div>
              <div className="auth-stats">
                <div className="auth-stat">
                  <div className="auth-stat-n">1.2M+</div>
                  <div className="auth-stat-l">Tracks</div>
                </div>
                <div className="auth-stat-sep" />
                <div className="auth-stat">
                  <div className="auth-stat-n">8</div>
                  <div className="auth-stat-l">Languages</div>
                </div>
                <div className="auth-stat-sep" />
                <div className="auth-stat">
                  <div className="auth-stat-n">Free</div>
                  <div className="auth-stat-l">Always</div>
                </div>
              </div>

              {/* Footer */}
              <div className="auth-footer">
                <button className="auth-guest-btn" onClick={onClose}>
                  Continue as guest <ArrowRight size={13} />
                </button>
              </div>

            </div>
          </div>
        </div>
      </div>

      {/* ─── Forgot Password Modal ─── */}
      <AnimatePresence>
        {showForgot && (
          <motion.div className="auth-forgot-bg"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="auth-forgot-box"
              initial={{ scale: 0.88, y: 18, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.88, y: 18, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <KeyRound size={19} color={accent} />
                  <h3 style={{ fontFamily: fonts.display, fontSize: '1.12rem', fontWeight: 800, color: colors.ink, margin: 0 }}>
                    Password Recovery
                  </h3>
                </div>
                <button onClick={() => setShowForgot(false)}
                  style={{ background: 'none', border: 'none', color: colors.inkMuted, cursor: 'pointer', padding: 4, display: 'flex' }}>
                  <X size={16} />
                </button>
              </div>
              <p style={{ fontFamily: fonts.primary, fontSize: '0.82rem', color: colors.inkMuted, lineHeight: 1.5, marginBottom: 18 }}>
                Enter your registered email and we'll send a secure reset link to your inbox.
              </p>
              <form onSubmit={onForgotSubmit}>
                <Input id="auth-forgot-email" label="Your email address" type="text" icon={Mail}
                  value={forgotEmail} onChange={e => setForgotEmail(e.target.value)}
                  valid={/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail)}
                  accent={accent} colors={colors} fonts={fonts} isDark={isDark} autoFocus />
                <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                  <button type="button" onClick={() => setShowForgot(false)}
                    style={{ flex: 1, height: 43, borderRadius: 10, border: `1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`, background: 'transparent', color: colors.ink, fontFamily: fonts.primary, fontSize: '0.83rem', fontWeight: 600, cursor: 'pointer' }}>
                    Cancel
                  </button>
                  <button type="submit" disabled={!forgotEmail || forgotSent}
                    style={{ flex: 1, height: 43, borderRadius: 10, border: 'none', background: accent, color: '#fff', fontFamily: fonts.primary, fontSize: '0.83rem', fontWeight: 700, cursor: forgotEmail && !forgotSent ? 'pointer' : 'not-allowed', opacity: forgotEmail && !forgotSent ? 1 : 0.6, transition: 'opacity 0.15s' }}>
                    {forgotSent ? 'Sending…' : 'Send Reset Link'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
