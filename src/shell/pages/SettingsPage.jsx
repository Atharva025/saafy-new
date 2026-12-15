import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Sun, Moon, FolderOpen, Download, Trash2, CloudUpload, User } from 'lucide-react'
import { Button, Surface, Switch, Field, Slider, Modal, cn, FOCUS_RING } from '@/ui'
import { useTheme } from '@/context/ThemeContext'
import { usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { isElectron, electronStore, selectMusicFolder, getSystemInfo } from '@/lib/electron'
import { clearAppStorage } from '@/lib/security'
import { encryptedGetItem, encryptedSetItem } from '@/lib/encryption'
import { updateUserProfile } from '@/lib/api'

const AVATARS = [
  'linear-gradient(135deg, #FF512F 0%, #DD2476 100%)',
  'linear-gradient(135deg, #8A2387 0%, #E94057 50%, #F27121 100%)',
  'linear-gradient(135deg, #06beb6 0%, #48b1bf 100%)',
  'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
  'linear-gradient(135deg, #7F00FF 0%, #FF007F 100%)',
]

const PREMIUM = [
  { key: 'dynamicAccent', label: 'Match theme to album art', description: 'Pull accent colors from the current cover.' },
  { key: 'smartAutoplay', label: 'Smart autoplay', description: 'Keep music going by extending the queue automatically.' },
  { key: 'loudnessNormalization', label: 'Loudness normalization', description: 'Even out volume differences between tracks.' },
  { key: 'songRadioAutoplay', label: 'Song radio', description: 'Extend the queue with similar songs and artists.' },
]

const DESKTOP = [
  { key: 'startMinimized', label: 'Start minimized' },
  { key: 'minimizeToTray', label: 'Minimize to system tray' },
  { key: 'showNotifications', label: 'Show now-playing notifications' },
  { key: 'autoUpdate', label: 'Check for updates automatically' },
]

const TIMER_MINUTES = [5, 15, 30, 45, 60]

function Section({ id, title, description, children }) {
  return (
    <section aria-labelledby={id} className="py-6">
      <h2 id={id} className="sf-section-title">{title}</h2>
      {description && <p className="mt-1 text-sm text-sf-fg-muted">{description}</p>}
      <Surface level={1} className="mt-4 divide-y divide-sf-border px-5 py-2">{children}</Surface>
    </section>
  )
}

const Row = ({ children, className }) => <div className={cn('py-3', className)}>{children}</div>

export default function SettingsPage() {
  const { isDark, toggleTheme } = useTheme()
  const { openAuth } = useOutletContext()
  const toast = useToast()
  const {
    premiumSettings, togglePremiumSetting, crossfadeTime, setCrossfadeTime,
    sleepTimerTimeLeft, sleepTimerType, setSleepTimer, syncSettingsToCloud,
  } = usePlayer()

  const [user, setUser] = useState(() => encryptedGetItem('saafy_user', null))
  const [profile, setProfile] = useState({
    displayName: user?.displayName || '',
    bio: user?.bio || '',
    avatarColor: user?.avatarColor || AVATARS[0],
  })
  const [saving, setSaving] = useState(false)
  const [syncing, setSyncing] = useState(false)

  const [prefs, setPrefs] = useState({
    audioQuality: 'high', downloadLocation: '', startMinimized: false,
    showNotifications: true, minimizeToTray: true, autoUpdate: true,
  })
  const [info, setInfo] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const desktop = isElectron()

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const saved = desktop ? await electronStore.get('settings', {}) : encryptedGetItem('settings', {})
        if (alive) setPrefs((p) => ({ ...p, ...saved }))
        const sys = await getSystemInfo()
        if (alive) setInfo(sys)
      } catch { /* defaults are fine */ }
    })()
    return () => { alive = false }
  }, [desktop])

  // Preferences save immediately on change.
  const setPref = async (patch) => {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    try {
      if (desktop) await electronStore.set('settings', next)
      else encryptedSetItem('settings', next)
    } catch {
      toast.error('Could not save that setting')
    }
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await updateUserProfile(user.id || user._id, profile)
      if (res.success && res.user) {
        encryptedSetItem('saafy_user', res.user)
        setUser(res.user)
        await syncSettingsToCloud(res.user)
        toast.success('Profile updated')
      } else {
        toast.error(res.error || 'Failed to update profile')
      }
    } catch {
      toast.error('Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  const backup = async () => {
    setSyncing(true)
    try {
      await syncSettingsToCloud()
      toast.success('Settings backed up to the cloud')
    } catch {
      toast.error('Backup failed')
    } finally {
      setSyncing(false)
    }
  }

  const exportData = () => {
    const data = {
      settings: prefs,
      listeningHistory: encryptedGetItem('listening_history', []),
      theme: isDark ? 'dark' : 'light',
      exportDate: new Date().toISOString(),
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `saafy-backup-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Backup downloaded')
  }

  const clearCache = () => {
    clearAppStorage()
    setConfirmClear(false)
    toast.success('Cache cleared')
  }

  const timerActive = sleepTimerType === 'time' && sleepTimerTimeLeft != null
  const timeLeft = timerActive ? `${Math.floor(sleepTimerTimeLeft / 60)}:${String(sleepTimerTimeLeft % 60).padStart(2, '0')}` : null

  return (
    <div className="max-w-3xl">
      <h1 className="sf-page-title">Settings</h1>

      <Section id="account" title="Account" description="Your profile and cloud backup.">
        {user ? (
          <>
            <Row>
              <form onSubmit={saveProfile} className="space-y-4">
                <div className="flex items-center gap-4">
                  <span className="size-14 shrink-0 rounded-full" style={{ background: profile.avatarColor }} aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-sf-fg">@{user.username}</p>
                    <p className="text-sm text-sf-fg-muted">{user.email}</p>
                  </div>
                </div>
                <Field label="Display name" value={profile.displayName} maxLength={40} onChange={(e) => setProfile({ ...profile, displayName: e.target.value })} />
                <Field as="textarea" label="Bio" value={profile.bio} maxLength={200} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} />
                <fieldset>
                  <legend className="mb-1.5 text-sm font-semibold text-sf-fg">Avatar color</legend>
                  <div className="flex gap-2">
                    {AVATARS.map((g, i) => (
                      <button
                        key={g}
                        type="button"
                        aria-label={`Avatar color ${i + 1}`}
                        aria-pressed={profile.avatarColor === g}
                        onClick={() => setProfile({ ...profile, avatarColor: g })}
                        style={{ background: g }}
                        className={cn('size-9 rounded-full cursor-pointer sf-transition', FOCUS_RING, profile.avatarColor === g ? 'ring-2 ring-sf-fg ring-offset-2 ring-offset-sf-surface-1' : 'opacity-80 hover:opacity-100')}
                      />
                    ))}
                  </div>
                </fieldset>
                <Button type="submit" variant="primary" loading={saving}>Save profile</Button>
              </form>
            </Row>
            <Row className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-sf-fg">Cloud backup</p>
                <p className="text-sm text-sf-fg-muted">EQ presets, audio effects and playback settings sync to your account.</p>
              </div>
              <Button variant="secondary" size="sm" icon={CloudUpload} loading={syncing} onClick={backup}>Back up now</Button>
            </Row>
          </>
        ) : (
          <Row className="flex items-center justify-between gap-4">
            <p className="text-sm text-sf-fg-muted">Sign in to edit your profile and sync settings across devices.</p>
            <Button variant="primary" size="sm" icon={User} onClick={openAuth}>Sign in</Button>
          </Row>
        )}
      </Section>

      <Section id="appearance" title="Appearance">
        <Row className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-sf-fg">Theme</p>
            <p className="text-sm text-sf-fg-muted">Currently {isDark ? 'dark' : 'light'}.</p>
          </div>
          <Button variant="secondary" size="sm" icon={isDark ? Sun : Moon} onClick={toggleTheme}>
            Switch to {isDark ? 'light' : 'dark'}
          </Button>
        </Row>
      </Section>

      <Section id="playback" title="Playback">
        <Row>
          <Field as="select" label="Streaming quality" value={prefs.audioQuality} onChange={(e) => setPref({ audioQuality: e.target.value })}>
            <option value="low">Low (96 kbps) — saves data</option>
            <option value="medium">Medium (128 kbps) — balanced</option>
            <option value="high">High (320 kbps) — best quality</option>
          </Field>
        </Row>
        <Row>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-sm font-medium text-sf-fg">Crossfade</span>
            <span className="text-sm tabular-nums text-sf-fg-muted">{crossfadeTime > 0 ? `${crossfadeTime}s` : 'Off'}</span>
          </div>
          <Slider label="Crossfade seconds" value={crossfadeTime || 0} min={0} max={12} step={1} onChange={setCrossfadeTime} valueText={crossfadeTime > 0 ? `${crossfadeTime} seconds` : 'Off'} />
        </Row>
        {PREMIUM.map(({ key, label, description }) => (
          <Row key={key}>
            <Switch checked={!!premiumSettings?.[key]} onChange={() => togglePremiumSetting(key)} label={label} description={description} />
          </Row>
        ))}
      </Section>

      <Section id="sleep" title="Sleep timer" description="Pause playback automatically after a set time.">
        <Row>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Sleep timer duration">
            {TIMER_MINUTES.map((m) => {
              const active = timerActive && Math.round(sleepTimerTimeLeft / 60) === m
              return (
                <Button key={m} size="sm" variant={active ? 'primary' : 'secondary'} aria-pressed={active} onClick={() => setSleepTimer(m)}>{m} min</Button>
              )
            })}
            <Button size="sm" variant={sleepTimerType === 'ended' ? 'primary' : 'secondary'} aria-pressed={sleepTimerType === 'ended'} onClick={() => setSleepTimer('ended')}>End of song</Button>
            {(timerActive || sleepTimerType === 'ended') && <Button size="sm" variant="ghost" onClick={() => setSleepTimer(null)}>Cancel</Button>}
          </div>
          {timeLeft && <p className="mt-3 text-sm text-sf-fg-muted" aria-live="polite">Pausing in {timeLeft}</p>}
        </Row>
      </Section>

      {desktop && (
        <Section id="desktop" title="Desktop app">
          {DESKTOP.map(({ key, label }) => (
            <Row key={key}><Switch checked={!!prefs[key]} onChange={(v) => setPref({ [key]: v })} label={label} /></Row>
          ))}
          <Row>
            <Field label="Download folder" value={prefs.downloadLocation} readOnly placeholder="Not set" />
            <Button variant="secondary" size="sm" icon={FolderOpen} className="mt-2" onClick={async () => { const f = await selectMusicFolder(); if (f) setPref({ downloadLocation: f }) }}>
              Choose folder
            </Button>
          </Row>
        </Section>
      )}

      <Section id="data" title="Data & privacy">
        <Row className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-sf-fg">Export your data</p>
            <p className="text-sm text-sf-fg-muted">Download settings and listening history as JSON.</p>
          </div>
          <Button variant="secondary" size="sm" icon={Download} onClick={exportData}>Export</Button>
        </Row>
        <Row className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-sf-fg">Clear local cache</p>
            <p className="text-sm text-sf-fg-muted">Removes cached data stored on this device.</p>
          </div>
          <Button variant="danger" size="sm" icon={Trash2} onClick={() => setConfirmClear(true)}>Clear</Button>
        </Row>
      </Section>

      {info && (
        <p className="pb-4 text-xs text-sf-fg-subtle">
          Saafy {info.version} · {info.platform} · {info.isElectron ? 'Desktop app' : 'Web app'}
        </p>
      )}

      <Modal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear local cache?"
        footer={<><Button variant="ghost" onClick={() => setConfirmClear(false)}>Cancel</Button><Button variant="danger" onClick={clearCache}>Clear cache</Button></>}
      >
        This removes locally stored data on this device. Your account and cloud backup are not affected.
      </Modal>
    </div>
  )
}
