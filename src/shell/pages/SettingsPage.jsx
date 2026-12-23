import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Sun, Moon, FolderOpen, Download, Trash2, User, Palette, Play, Monitor, ShieldCheck, Sparkles, SquareArrowDown, Info, Gift, RefreshCw } from 'lucide-react'
import { Button, Surface, Switch, Field, Slider, Modal, cn, FOCUS_RING } from '@/ui'
import { useTheme } from '@/context/ThemeContext'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { clearAppStorage } from '@/lib/security'
import { encryptedGetItem, encryptedSetItem } from '@/lib/encryption'
import { updateUserProfile } from '@/lib/api'
import TastePicker from '../TastePicker'
import { readTaste } from '../taste'
import { applyUpdate, usePwa } from '../usePwa'
import { downloadWindowsApp, useWindowsApp } from '../windowsApp'
import { closesToTray, isDesktop, opensAtStartup, setClosesToTray, setOpensAtStartup, setWidgetWanted, useWidgetWanted } from '@/lib/desktop'
import { APP_VERSION, LAST_UPDATED_EXACT } from '@/updates'

const AVATARS = [
  'linear-gradient(135deg, #FF512F 0%, #DD2476 100%)',
  'linear-gradient(135deg, #8A2387 0%, #E94057 50%, #F27121 100%)',
  'linear-gradient(135deg, #06beb6 0%, #48b1bf 100%)',
  'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
  'linear-gradient(135deg, #7F00FF 0%, #FF007F 100%)',
]

const PREMIUM = [
  { key: 'smartAutoplay', label: 'Autoplay', description: 'When the queue ends, keep playing similar songs.' },
  { key: 'loudnessNormalization', label: 'Even out volume', description: 'Keeps loud and quiet songs at a similar level.' },
  { key: 'dynamicAccent', label: 'Colors from album art', description: 'Tint the player with the current cover.' },
]

const NAV = [
  ['account', 'Account', User],
  ['appearance', 'Appearance', Palette],
  ['playback', 'Playback', Play],
  ...(isDesktop ? [['desktop', 'Windows app', Monitor]] : []),
  ['data', 'Data & privacy', ShieldCheck],
  ['about', 'About', Info],
]

function Section({ id, title, children }) {
  return (
    <section id={`set-${id}`} aria-labelledby={id} className="scroll-mt-24">
      <h2 id={id} className="sf-section-title mb-3">
        {title}
      </h2>
      <Surface level={1} className="sf-settings-panel divide-y divide-sf-border px-5 phone:px-4">{children}</Surface>
    </section>
  )
}

/** One setting: text on the left, its control on the right. `wide` controls go underneath on phones. */
function Row({ title, description, wide, children }) {
  return (
    <div className={cn('flex items-center justify-between gap-x-6 gap-y-3 py-4 phone:gap-x-4', wide && 'phone:flex-col phone:items-stretch')}>
      <div className="min-w-0">
        <p className="text-sm font-medium text-sf-fg">{title}</p>
        {description && <p className="mt-0.5 break-words text-sm text-sf-fg-muted">{description}</p>}
      </div>
      {children && <div className="flex shrink-0 justify-end md:w-56 md:max-w-[45%] land:w-56 land:max-w-[45%]">{children}</div>}
    </div>
  )
}

const ToggleRow = (props) => <div className="py-1.5"><Switch {...props} className="!px-0" /></div>

/** Only in the Windows app. */
function DesktopSettings() {
  const [startup, setStartup] = useState(false)
  const [tray, setTray] = useState(closesToTray)
  const widget = useWidgetWanted()
  useEffect(() => { opensAtStartup().then(setStartup) }, [])
  return (
    <Section id="desktop" title="Windows app">
      <ToggleRow
        checked={startup}
        onChange={async (on) => setStartup(await setOpensAtStartup(on))}
        label="Open Saafy when Windows starts"
        description="It waits quietly in the tray until you need it."
      />
      <ToggleRow
        checked={widget}
        onChange={setWidgetWanted}
        label="Mini player"
        description="A small player stays on screen while Saafy is minimised or in the tray. Drag it anywhere."
      />
      <ToggleRow
        checked={tray}
        onChange={(on) => { setClosesToTray(on); setTray(on) }}
        label="Keep playing when the window is closed"
        description="Saafy stays in the tray. Turn this off to quit it with the window."
      />
    </Section>
  )
}

export default function SettingsPage() {
  const { isDark, toggleTheme } = useTheme()
  const { openAuth, openNews, install, user: account } = useOutletContext()
  const toast = useToast()
  const pwa = usePwa()
  const windowsApp = useWindowsApp()
  const { premiumSettings, togglePremiumSetting, crossfadeTime, setCrossfadeTime, syncSettingsToCloud } = usePlayer()

  const [user, setUser] = useState(() => encryptedGetItem('saafy_user', null))
  const [profile, setProfile] = useState({
    displayName: user?.displayName || '',
    bio: user?.bio || '',
    avatarColor: user?.avatarColor || AVATARS[0],
  })
  const [saving, setSaving] = useState(false)
  const [tasteOpen, setTasteOpen] = useState(false)
  const [taste, setTaste] = useState(readTaste)

  const [prefs, setPrefs] = useState({ audioQuality: 'high' })
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    const sync = () => setTaste(readTaste())
    window.addEventListener('saafy-taste', sync)
    return () => window.removeEventListener('saafy-taste', sync)
  }, [])

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const saved = encryptedGetItem('settings', {})
        if (alive) setPrefs((p) => ({ ...p, ...saved }))
      } catch { /* defaults are fine */ }
    })()
    return () => { alive = false }
  }, [])

  // Preferences save immediately on change.
  const setPref = async (patch) => {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    try {
      encryptedSetItem('settings', next)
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

  // highlight the section being read
  const [section, setSection] = useState(NAV[0][0])
  useEffect(() => {
    const scroller = document.getElementById('main-content')
    if (!scroller) return undefined
    const sync = () => {
      const atEnd = scroller.scrollTop > 0 && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 8
      const passed = NAV.filter(([id]) => (document.getElementById(`set-${id}`)?.getBoundingClientRect().top ?? Infinity) < 160)
      setSection((atEnd ? NAV.at(-1) : passed.at(-1) || NAV[0])[0])
    }
    scroller.addEventListener('scroll', sync, { passive: true })
    return () => scroller.removeEventListener('scroll', sync)
  }, [])

  const go = (id) => document.getElementById(`set-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const versionNote = pwa.updateFailed
    ? 'The update did not work. Check your connection and try again.'
    : pwa.updateReady
      ? `A new version is ready. Updating ${isDesktop ? 'restarts Saafy' : 'reloads the page'}.`
      : 'Saafy keeps itself up to date.'
  const tasteCount = taste.languages.length + taste.artists.length

  return (
    <div>
      <header className="sf-page-head sf-page-header mb-8 phone:mb-3">
        <p className="sf-eyebrow">Preferences</p>
        <h1 className="sf-page-title mt-1.5">Settings</h1>
      </header>

      <div className="grid gap-6 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-12">
        <nav aria-label="Settings sections" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 phone:hidden lg:sticky lg:top-24 lg:mx-0 lg:flex-col lg:self-start lg:overflow-visible lg:px-0">
          {NAV.map(([id, label, Icon]) => (
            <button key={id} type="button" aria-current={section === id ? 'true' : undefined} onClick={() => go(id)} className={cn('inline-flex shrink-0 cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-full px-3.5 py-2 touch:min-h-11 text-[13px] font-medium sf-transition hover:bg-sf-surface-2 hover:text-sf-fg lg:rounded-sf-md lg:px-3', FOCUS_RING, section === id ? 'bg-sf-surface-3 text-sf-fg' : 'text-sf-fg-muted')}>
              <Icon size={16} aria-hidden="true" /> {label}
            </button>
          ))}
        </nav>

        <div className="flex min-w-0 max-w-2xl flex-col gap-10 phone:gap-7">
          <Section id="account" title="Account">
            {user && account ? (
              <form onSubmit={saveProfile} className="space-y-5 py-5">
                <div className="flex items-center gap-4">
                  <span className="size-14 shrink-0 rounded-full" style={{ background: profile.avatarColor }} aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-sf-fg">@{user.username}</p>
                    <p className="truncate text-sm text-sf-fg-muted">{user.email}</p>
                  </div>
                </div>
                <Field label="Display name" value={profile.displayName} maxLength={40} onChange={(e) => setProfile({ ...profile, displayName: e.target.value })} />
                <fieldset>
                  <legend className="mb-2 text-xs font-semibold text-sf-fg-muted">Avatar color</legend>
                  <div className="flex flex-wrap gap-2.5">
                    {AVATARS.map((g, i) => (
                      <button
                        key={g}
                        type="button"
                        aria-label={`Avatar color ${i + 1}`}
                        aria-pressed={profile.avatarColor === g}
                        onClick={() => setProfile({ ...profile, avatarColor: g })}
                        style={{ background: g }}
                        className={cn('size-9 cursor-pointer rounded-full sf-transition', FOCUS_RING, profile.avatarColor === g ? 'ring-2 ring-sf-fg ring-offset-2 ring-offset-sf-surface-1' : 'opacity-80 hover:opacity-100')}
                      />
                    ))}
                  </div>
                </fieldset>
                <Button type="submit" variant="primary" loading={saving}>Save changes</Button>
              </form>
            ) : (
              <Row title="You're not signed in" description="Sign in to keep your playlists and settings on every device.">
                <Button variant="primary" size="sm" icon={User} onClick={openAuth}>Sign in</Button>
              </Row>
            )}
          </Section>

          <Section id="appearance" title="Appearance">
            <Row title="Theme">
              <div role="group" aria-label="Theme" className="sf-tabs inline-flex gap-0.5">
                {[['light', 'Light', Sun], ['dark', 'Dark', Moon]].map(([k, label, Icon]) => {
                  const on = (k === 'dark') === isDark
                  return (
                    <button key={k} type="button" aria-pressed={on} onClick={() => !on && toggleTheme()} className={cn('sf-tab inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold', FOCUS_RING, on && 'sf-tab--active')}>
                      <Icon size={14} aria-hidden="true" /> {label}
                    </button>
                  )
                })}
              </div>
            </Row>
            <Row title="Your music taste" description={tasteCount ? `${tasteCount} picked. Used for “Picked for you” on Home.` : 'Pick languages and artists to personalise Home.'}>
              <Button variant="secondary" size="sm" icon={Sparkles} onClick={() => setTasteOpen(true)}>{tasteCount ? 'Edit' : 'Choose'}</Button>
            </Row>
          </Section>

          <Section id="playback" title="Playback">
            <Row wide title="Streaming quality" description="Lower quality uses less data.">
              <Field as="select" className="w-full" label="Streaming quality" hideLabel value={prefs.audioQuality} onChange={(e) => setPref({ audioQuality: e.target.value })}>
                <option value="low">Low · 96 kbps</option>
                <option value="medium">Medium · 128 kbps</option>
                <option value="high">High · 320 kbps</option>
              </Field>
            </Row>
            <Row wide title="Crossfade" description={crossfadeTime > 0 ? `Songs blend over ${crossfadeTime} seconds.` : 'Songs play back to back.'}>
              <Slider label="Crossfade seconds" value={crossfadeTime || 0} min={0} max={12} step={1} onChange={setCrossfadeTime} valueText={crossfadeTime > 0 ? `${crossfadeTime} seconds` : 'Off'} />
            </Row>
            {PREMIUM.map(({ key, label, description }) => (
              <ToggleRow key={key} checked={!!premiumSettings?.[key]} onChange={() => togglePremiumSetting(key)} label={label} description={description} />
            ))}
          </Section>

          {isDesktop && <DesktopSettings />}

          <Section id="data" title="Data & privacy">
            <Row title="Export your data" description="Settings and listening history, as a JSON file.">
              <Button variant="secondary" size="sm" icon={Download} onClick={exportData}>Export</Button>
            </Row>
            <Row title="Clear local cache" description="Removes data stored on this device. Your account is not affected.">
              <Button variant="danger" size="sm" icon={Trash2} onClick={() => setConfirmClear(true)}>Clear</Button>
            </Row>
          </Section>

          <Section id="about" title="About">
            {!pwa.installed && (
              <Row title="Install Saafy" description="Open it in its own window, with its own icon, like a regular app.">
                <Button variant="secondary" size="sm" icon={SquareArrowDown} onClick={install}>Install</Button>
              </Row>
            )}
            {windowsApp && (
              <Row wide title="Saafy for Windows" description="A separate app that keeps playing in the tray and works with your media keys.">
                <Button variant="secondary" size="sm" icon={Download} onClick={() => downloadWindowsApp(windowsApp)}>Download for Windows</Button>
              </Row>
            )}
            <Row title={`Version ${APP_VERSION}`} description={versionNote}>
              {pwa.updateReady && <Button variant="primary" size="sm" icon={RefreshCw} loading={pwa.updating} onClick={applyUpdate}>{pwa.updating ? 'Updating…' : 'Update'}</Button>}
            </Row>
            <Row title="What's new" description={`Last updated ${LAST_UPDATED_EXACT}`}>
              <Button variant="secondary" size="sm" icon={Gift} onClick={openNews}>See changes</Button>
            </Row>
          </Section>

        </div>
      </div>

      <TastePicker open={tasteOpen} onClose={() => setTasteOpen(false)} initial={taste} />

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
