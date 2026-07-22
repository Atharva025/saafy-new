import { useState, useEffect } from 'react'
import { useTheme } from '@/context/ThemeContext'
import { usePlayer } from '@/context/PlayerContext'
import { isElectron, electronStore, selectMusicFolder, getSystemInfo } from '@/lib/electron'
import { clearAppStorage } from '@/lib/security'
import { encryptedGetItem, encryptedSetItem } from '@/lib/encryption'
import { useResponsive } from '@/hooks/useResponsive'
import { updateUserProfile } from '@/lib/api'

export default function Settings() {
    const { colors, fonts, isDark, toggleTheme } = useTheme()
    const { 
        premiumSettings, 
        togglePremiumSetting, 
        crossfadeTime, 
        setCrossfadeTime,
        sleepTimerTimeLeft,
        sleepTimerType,
        setSleepTimer,
        syncSettingsToCloud
    } = usePlayer()
    const { isMobile, isTiny } = useResponsive()

    const [currentUser, setCurrentUser] = useState(() => {
        return encryptedGetItem('saafy_user', null)
    })
    const [displayName, setDisplayName] = useState(currentUser?.displayName || '')
    const [bio, setBio] = useState(currentUser?.bio || '')
    const [avatarColor, setAvatarColor] = useState(currentUser?.avatarColor || 'linear-gradient(135deg, #FF512F 0%, #DD2476 100%)')
    
    const [isUpdatingProfile, setIsUpdatingProfile] = useState(false)
    const [profileMessage, setProfileMessage] = useState('')
    
    const [isSyncingCloud, setIsSyncingCloud] = useState(false)
    const [syncMessage, setSyncMessage] = useState('')

    const presetGradients = [
        { name: 'Sunset Glow', value: 'linear-gradient(135deg, #FF512F 0%, #DD2476 100%)' },
        { name: 'Mystic Purple', value: 'linear-gradient(135deg, #8A2387 0%, #E94057 50%, #F27121 100%)' },
        { name: 'Ocean Breeze', value: 'linear-gradient(135deg, #06beb6 0%, #48b1bf 100%)' },
        { name: 'Forest Mint', value: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)' },
        { name: 'Cosmic Lavender', value: 'linear-gradient(135deg, #7F00FF 0%, #FF007F 100%)' },
    ]

    const handleUpdateProfile = async (e) => {
        e.preventDefault()
        if (!currentUser) return

        setIsUpdatingProfile(true)
        setProfileMessage('')

        try {
            const userId = currentUser.id || currentUser._id
            const res = await updateUserProfile(userId, { displayName, bio, avatarColor })
            if (res.success && res.user) {
                encryptedSetItem('saafy_user', res.user)
                setCurrentUser(res.user)
                setProfileMessage('Profile updated successfully!')
                setTimeout(() => setProfileMessage(''), 3000)
                await syncSettingsToCloud(res.user)
            } else {
                setProfileMessage(res.error || 'Failed to update profile')
            }
        } catch (err) {
            setProfileMessage('An error occurred')
        } finally {
            setIsUpdatingProfile(false)
        }
    }

    const handleForceSyncSettings = async () => {
        if (!currentUser) return
        setIsSyncingCloud(true)
        setSyncMessage('')
        try {
            await syncSettingsToCloud()
            setSyncMessage('Settings successfully backed up to Cloud!')
            setTimeout(() => setSyncMessage(''), 3000)
        } catch (err) {
            setSyncMessage('Failed to sync settings')
        } finally {
            setIsSyncingCloud(false)
        }
    }

    const [analytics, setAnalytics] = useState(null)
    const [loadingAnalytics, setLoadingAnalytics] = useState(false)

    useEffect(() => {
        const user = encryptedGetItem('saafy_user', null)
        if (user) {
            const fetchAnalytics = async () => {
                setLoadingAnalytics(true)
                try {
                    const userId = user.id || user._id
                    const { getListeningAnalytics } = await import('@/lib/api')
                    const res = await getListeningAnalytics(userId)
                    if (res.success && res.stats) {
                        setAnalytics(res.stats)
                    }
                } catch (err) {
                    console.error("Failed to load analytics summary:", err)
                } finally {
                    setLoadingAnalytics(false)
                }
            }
            fetchAnalytics()
        }
    }, [])

    // State
    const [settings, setSettings] = useState({
        audioQuality: 'high',
        downloadLocation: '',
        startMinimized: false,
        showNotifications: true,
        minimizeToTray: true,
        autoUpdate: true,
        theme: isDark ? 'dark' : 'light',
        volume: 0.7
    })

    const [systemInfo, setSystemInfo] = useState(null)
    const [isSaving, setIsSaving] = useState(false)
    const [savedMessage, setSavedMessage] = useState('')
    const [showClearConfirm, setShowClearConfirm] = useState(false)

    // Load settings on mount
    useEffect(() => {
        loadSettings()
        loadSystemInfo()
    }, [])

    const loadSettings = async () => {
        try {
            if (isElectron()) {
                const saved = await electronStore.get('settings', {})
                setSettings(prev => ({ ...prev, ...saved }))
            } else {
                const saved = encryptedGetItem('settings', {})
                setSettings(prev => ({ ...prev, ...saved }))
            }
        } catch (error) {
            console.error('Failed to load settings:', error)
        }
    }

    const loadSystemInfo = async () => {
        const info = await getSystemInfo()
        setSystemInfo(info)
    }

    const saveSettings = async () => {
        setIsSaving(true)
        try {
            if (isElectron()) {
                await electronStore.set('settings', settings)
            } else {
                encryptedSetItem('settings', settings)
            }

            setSavedMessage('Settings saved successfully!')
            setTimeout(() => setSavedMessage(''), 3000)
        } catch (error) {
            console.error('Failed to save settings:', error)
            setSavedMessage('Failed to save settings')
        }
        setIsSaving(false)
    }

    const handleSelectDownloadLocation = async () => {
        const folder = await selectMusicFolder()
        if (folder) {
            setSettings(prev => ({ ...prev, downloadLocation: folder }))
        }
    }

    const handleClearCache = () => {
        clearAppStorage()
        setSavedMessage('Cache cleared successfully!')
        setShowClearConfirm(false)
        setTimeout(() => setSavedMessage(''), 3000)
    }

    const handleExportData = () => {
        try {
            const data = {
                settings,
                listeningHistory: encryptedGetItem('listening_history', []),
                theme: encryptedGetItem('theme', 'dark'),
                exportDate: new Date().toISOString()
            }

            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `saafy-backup-${Date.now()}.json`
            a.click()
            URL.revokeObjectURL(url)

            setSavedMessage('Data exported successfully!')
            setTimeout(() => setSavedMessage(''), 3000)
        } catch (error) {
            console.error('Export failed:', error)
            setSavedMessage('Export failed')
        }
    }

    /* â”€â”€ Shared style helpers (Simplified to layout-only props) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
    const cardStyle = {
        background: isDark ? 'rgba(32, 28, 24, 0.65)' : 'rgba(255, 255, 255, 0.75)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        padding: '24px',
        borderRadius: '18px',
        border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.85)'}`,
        boxShadow: isDark ? '0 12px 36px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255,255,255,0.12)' : '0 10px 28px rgba(26, 22, 20, 0.07), inset 0 1.5px 0 #ffffff',
    }

    const inputStyle = {
        width: '100%',
        padding: isMobile ? '12px 14px' : '10px 12px',
        backgroundColor: colors.paperDarker,
        color: colors.ink,
        border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.65)'}`,
        borderRadius: '10px',
        // 16px minimum on mobile prevents iOS auto-zoom on input focus
        fontSize: isMobile ? '16px' : '14px',
        fontFamily: fonts.primary,
        cursor: 'pointer',
        outline: 'none',
        boxSizing: 'border-box',
    }

    const btnRaisedStyle = {
        padding: isMobile ? '12px 20px' : '10px 24px',
        background: `linear-gradient(145deg, ${colors.accent} 0%, ${isDark ? '#F0956C' : '#A84030'} 100%)`,
        color: '#fff',
        border: '1px solid rgba(255,255,255,0.22)',
        borderRadius: '10px',
        cursor: 'pointer',
        fontSize: isMobile ? '16px' : '14px',
        fontWeight: 600,
        fontFamily: fonts.primary,
        textShadow: '0 1px 2px rgba(0,0,0,0.25)',
        width: isMobile ? '100%' : 'auto',
    }

    const btnSecondaryStyle = {
        padding: isMobile ? '12px 16px' : '12px 20px',
        background: colors.paperDarker,
        color: colors.ink,
        border: `1px solid ${isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.70)'}`,
        borderRadius: '10px',
        cursor: 'pointer',
        fontSize: isMobile ? '16px' : '14px',
        fontWeight: 500,
        fontFamily: fonts.primary,
        textAlign: 'left',
        width: isMobile ? '100%' : 'auto',
    }

    const btnDangerStyle = {
        ...btnSecondaryStyle,
        color: '#FF6B6B',
        border: '1px solid rgba(255,75,75,0.28)',
    }

    return (
        <div style={{
            minHeight: '100vh',
            backgroundColor: colors.paper,
            color: colors.ink,
            padding: isMobile ? 'clamp(80px,18vw,96px) 16px 40px' : 'clamp(88px,12vw,100px) clamp(20px,4vw,40px) 60px',
            fontFamily: fonts.primary,
            boxSizing: 'border-box',
        }}>
            <div style={{ maxWidth: '900px', margin: '0 auto' }}>
                {/* Header */}
                <div style={{ marginBottom: isMobile ? '24px' : '40px' }}>
                    <h1 style={{
                        fontSize: isTiny ? '1.8rem' : isMobile ? '2.2rem' : 'clamp(2rem,5vw,3rem)',
                        fontWeight: '700',
                        fontFamily: fonts.display,
                        marginBottom: '8px',
                        textShadow: `0 2px 4px var(--ske-shadow), 0 -1px 0 var(--ske-highlight)`,
                        lineHeight: 1.1,
                    }}>Settings</h1>
                    <p style={{ color: colors.inkMuted, fontSize: isMobile ? '0.9rem' : '1rem' }}>
                        Customize your Saafy experience
                    </p>
                </div>

                {/* System Info */}
                {systemInfo && (
                    <div 
                        className="ske-card ske-textured"
                        style={{
                            ...cardStyle,
                            marginBottom: '30px',
                        }}
                    >
                        <h3 style={{ fontSize: isMobile ? '1rem' : '1.1rem', fontWeight: '600', marginBottom: '12px' }}>
                            System Information
                        </h3>
                        <div style={{ fontSize: isMobile ? '0.85rem' : '0.9rem', color: colors.inkMuted }}>
                            <p>Version: {systemInfo.version}</p>
                            <p>Platform: {systemInfo.platform}</p>
                            <p>Mode: {systemInfo.isElectron ? 'Desktop App' : 'Web App'}</p>
                        </div>
                    </div>
                )}

                {/* Appearance */}
                <section style={{ marginBottom: isMobile ? '20px' : '30px' }}>
                    <h2 style={{ fontSize: isMobile ? '1.15rem' : 'clamp(1.2rem,3vw,1.5rem)', fontWeight: '700', marginBottom: '16px', fontFamily: fonts.display }}>
                        Appearance
                    </h2>
                    <div className="ske-card ske-textured" style={{ ...cardStyle }}>
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                        }}>
                            <div>
                                <div style={{ fontSize: isMobile ? '0.9rem' : '1rem', fontWeight: '600', marginBottom: '4px' }}>
                                    Dark Mode
                                </div>
                                <div style={{ fontSize: isMobile ? '0.78rem' : '0.875rem', color: colors.inkMuted }}>
                                    Use dark theme for better nighttime viewing
                                </div>
                            </div>
                            <button
                                onClick={() => {
                                    toggleTheme()
                                    setSettings(prev => ({
                                        ...prev,
                                        theme: !isDark ? 'dark' : 'light'
                                    }))
                                }}
                                className="ske-raised ske-spring-btn"
                                style={{ ...btnRaisedStyle }}
                            >
                                {isDark ? 'Switch to Light' : 'Switch to Dark'}
                            </button>
                        </div>
                    </div>
                </section>

                {/* Audio Quality */}
                <section style={{ marginBottom: '30px' }}>
                    <h2 style={{ fontSize: isMobile ? '1.15rem' : 'clamp(1.2rem,3vw,1.5rem)', fontWeight: '700', marginBottom: isMobile ? '14px' : '20px', fontFamily: fonts.display }}>
                        Audio
                    </h2>
                    <div className="ske-card ske-textured" style={{ ...cardStyle }}>
                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ fontSize: '16px', fontWeight: '500', display: 'block', marginBottom: '10px' }}>
                                Streaming Quality
                            </label>
                            <select
                                value={settings.audioQuality}
                                onChange={(e) => setSettings(prev => ({ ...prev, audioQuality: e.target.value }))}
                                className="ske-recessed"
                                style={{ ...inputStyle }}
                            >
                                <option value="low">Low (96 kbps) - Save bandwidth</option>
                                <option value="medium">Medium (128 kbps) - Balanced</option>
                                <option value="high">High (320 kbps) - Best quality</option>
                            </select>
                        </div>

                        {isElectron() && (
                            <div>
                                <label style={{ fontSize: '16px', fontWeight: '500', display: 'block', marginBottom: '10px' }}>
                                    Download Location
                                </label>
                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <input
                                        type="text"
                                        value={settings.downloadLocation}
                                        readOnly
                                        placeholder="Select a folder..."
                                        className="ske-recessed"
                                        style={{
                                            ...inputStyle,
                                            flex: 1,
                                            cursor: 'default',
                                        }}
                                    />
                                    <button
                                        onClick={handleSelectDownloadLocation}
                                        className="ske-raised ske-spring-btn"
                                        style={{ ...btnRaisedStyle, whiteSpace: 'nowrap' }}
                                    >
                                        Browse
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </section>

                {/* Desktop Settings (Electron only) */}
                {isElectron() && (
                    <section style={{ marginBottom: '30px' }}>
                        <h2 style={{ fontSize: isMobile ? '1.15rem' : 'clamp(1.2rem,3vw,1.5rem)', fontWeight: '700', marginBottom: isMobile ? '14px' : '20px', fontFamily: fonts.display }}>
                            Desktop App
                        </h2>
                        <div 
                            className="ske-card ske-textured"
                            style={{
                                ...cardStyle,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '16px'
                            }}
                        >
                            {[
                                { key: 'startMinimized', label: 'Start app minimized' },
                                { key: 'minimizeToTray', label: 'Minimize to system tray' },
                                { key: 'showNotifications', label: 'Show now playing notifications' },
                                { key: 'autoUpdate', label: 'Automatically check for updates' },
                            ].map(({ key, label }) => (
                                <label key={key} style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '12px',
                                    cursor: 'pointer',
                                    padding: '10px 12px',
                                    borderRadius: '10px',
                                    background: settings[key]
                                        ? (isDark ? 'rgba(196,92,62,0.08)' : 'rgba(196,92,62,0.05)')
                                        : 'transparent',
                                    boxShadow: settings[key]
                                        ? `inset 1px 2px 4px var(--ske-inner-shadow), inset -1px -1px 2px var(--ske-inner-highlight)`
                                        : 'none',
                                    border: `1px solid ${settings[key] ? colors.accent + '44' : 'transparent'}`,
                                    transition: 'all 0.15s ease',
                                }}>
                                    <div
                                        onClick={() => setSettings(prev => ({ ...prev, [key]: !prev[key] }))}
                                        style={{
                                            width: '44px',
                                            height: '24px',
                                            borderRadius: '12px',
                                            background: settings[key]
                                                ? `linear-gradient(145deg, ${colors.accent}, ${isDark ? '#F0956C' : '#A84030'})`
                                                : colors.paperDarker,
                                            backgroundImage: 'var(--background-image-ske-button)',
                                            border: `1px solid ${settings[key] ? 'rgba(255,255,255,0.22)' : (isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.65)')}`,
                                            boxShadow: settings[key]
                                                ? `inset 0 1px 1px rgba(255,255,255,0.25), inset 0 -1px 2px rgba(0,0,0,0.2), 0 2px 6px ${colors.accent}45`
                                                : `inset 1px 2px 4px var(--ske-inner-shadow), inset -1px -1px 2px var(--ske-inner-highlight)`,
                                            position: 'relative',
                                            cursor: 'pointer',
                                            flexShrink: 0,
                                            transition: 'background 0.2s ease, box-shadow 0.15s ease',
                                        }}>
                                        <div style={{
                                            position: 'absolute',
                                            top: '3px',
                                            left: settings[key] ? '22px' : '3px',
                                            width: '16px',
                                            height: '16px',
                                            borderRadius: '50%',
                                            background: settings[key] ? '#fff' : colors.paperDark,
                                            backgroundImage: 'var(--background-image-ske-button)',
                                            boxShadow: `1px 1px 3px var(--ske-shadow), -1px -1px 2px var(--ske-highlight)`,
                                            transition: 'left 0.18s cubic-bezier(0.25,0.46,0.45,0.94)',
                                        }} />
                                    </div>
                                    <span style={{ fontSize: '15px' }}>{label}</span>
                                </label>
                            ))}
                        </div>
                    </section>
                )}

                {/* Premium Personalization */}
                <section style={{ marginBottom: '30px' }}>
                    <h2 style={{ fontSize: isMobile ? '1.15rem' : 'clamp(1.2rem,3vw,1.5rem)', fontWeight: '700', marginBottom: isMobile ? '14px' : '20px', fontFamily: fonts.display }}>
                        Premium Personalization
                    </h2>
                    <div 
                        className="ske-card ske-textured"
                        style={{
                            ...cardStyle,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '16px'
                        }}
                    >
                        {[
                            { key: 'dynamicAccent', label: 'Dynamic theme matching (extract color from album art)' },
                            { key: 'smartAutoplay', label: 'AI Smart Autoplay (extends queue automatically)' },
                            { key: 'loudnessNormalization', label: 'Loudness Normalization (equalizes track volume)' },
                            { key: 'songRadioAutoplay', label: 'Start Song Radio (auto-extend queue with artist/song suggestions)' },
                        ].map(({ key, label }) => (
                            <label key={key} style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                cursor: 'pointer',
                                padding: '10px 12px',
                                borderRadius: '10px',
                                background: premiumSettings?.[key]
                                    ? (isDark ? 'rgba(196,92,62,0.08)' : 'rgba(196,92,62,0.05)')
                                    : 'transparent',
                                boxShadow: premiumSettings?.[key]
                                    ? `inset 1px 2px 4px var(--ske-inner-shadow), inset -1px -1px 2px var(--ske-inner-highlight)`
                                    : 'none',
                                border: `1px solid ${premiumSettings?.[key] ? colors.accent + '44' : 'transparent'}`,
                                transition: 'all 0.15s ease',
                            }}>
                                <div
                                    onClick={() => togglePremiumSetting(key)}
                                    style={{
                                        width: '44px',
                                        height: '24px',
                                        borderRadius: '12px',
                                        background: premiumSettings?.[key]
                                            ? `linear-gradient(145deg, ${colors.accent}, ${isDark ? '#F0956C' : '#A84030'})`
                                            : colors.paperDarker,
                                        backgroundImage: 'var(--background-image-ske-button)',
                                        border: `1px solid ${premiumSettings?.[key] ? 'rgba(255,255,255,0.22)' : (isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.65)')}`,
                                        boxShadow: premiumSettings?.[key]
                                            ? `inset 0 1px 1px rgba(255,255,255,0.25), inset 0 -1px 2px rgba(0,0,0,0.2), 0 2px 6px ${colors.accent}45`
                                            : `inset 1px 2px 4px var(--ske-inner-shadow), inset -1px -1px 2px var(--ske-inner-highlight)`,
                                        position: 'relative',
                                        cursor: 'pointer',
                                        flexShrink: 0,
                                        transition: 'background 0.2s ease, box-shadow 0.15s ease',
                                    }}>
                                    <div style={{
                                        position: 'absolute',
                                        top: '3px',
                                        left: premiumSettings?.[key] ? '22px' : '3px',
                                        width: '16px',
                                        height: '16px',
                                        borderRadius: '50%',
                                        background: premiumSettings?.[key] ? '#fff' : colors.paperDark,
                                        backgroundImage: 'var(--background-image-ske-button)',
                                        boxShadow: `1px 1px 3px var(--ske-shadow), -1px -1px 2px var(--ske-highlight)`,
                                        transition: 'left 0.18s cubic-bezier(0.25,0.46,0.45,0.94)',
                                    }} />
                                </div>
                                <span style={{ fontSize: '15px' }}>{label}</span>
                            </label>
                        ))}

                        {/* Audio Crossfading Range Slider */}
                        <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                            padding: '16px',
                            borderRadius: '12px',
                            background: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)',
                            border: `1px solid ${colors.rule}`,
                            marginTop: '8px'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '15px', fontWeight: 600 }}>Audio Crossfading</span>
                                <span style={{ fontFamily: fonts.mono, fontSize: '0.85rem', color: colors.accent, fontWeight: 700 }}>
                                    {crossfadeTime > 0 ? `${crossfadeTime}s` : 'Disabled'}
                                </span>
                            </div>
                            <input
                                type="range"
                                min="0"
                                max="12"
                                step="1"
                                value={crossfadeTime}
                                onChange={(e) => setCrossfadeTime(parseInt(e.target.value, 10))}
                                style={{
                                    width: '100%',
                                    cursor: 'pointer',
                                    accentColor: colors.accent
                                }}
                            />
                            <span style={{ fontSize: '0.75rem', color: colors.inkLight }}>
                                Overlaps the ending and incoming tracks for a continuous mix effect.
                            </span>
                        </div>
                    </div>
                </section>

                {/* Listening Analytics Wrapped Dashboard */}
                {analytics && (
                    <section style={{ marginBottom: '30px' }}>
                        <h2 style={{ fontSize: isMobile ? '1.15rem' : 'clamp(1.2rem,3vw,1.5rem)', fontWeight: '700', marginBottom: isMobile ? '14px' : '20px', fontFamily: fonts.display, display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth="2">
                                <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
                                <path d="M22 12A10 10 0 0 0 12 2v10z" />
                            </svg>
                            Your Listening Stats (Wrapped)
                        </h2>
                        
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
                            
                            {/* Listening Time Card */}
                            <div className="ske-card ske-textured" style={cardStyle}>
                                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 16px 0', borderBottom: `1px solid ${colors.rule}`, paddingBottom: '8px' }}>
                                    Activity Summary
                                </h3>
                                <div style={{ display: 'flex', gap: '24px', alignItems: 'center', padding: '10px 0' }}>
                                    <div style={{
                                        width: '64px',
                                        height: '64px',
                                        borderRadius: '50%',
                                        background: colors.paperDarker,
                                        border: `2px solid ${colors.accent}`,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        boxShadow: `0 4px 12px ${colors.accent}20`
                                    }}>
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth="2">
                                            <circle cx="12" cy="12" r="10" />
                                            <polyline points="12 6 12 12 16 14" />
                                        </svg>
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '2rem', fontWeight: 800, color: colors.ink }}>{analytics.totalMinutes}</div>
                                        <div style={{ fontSize: '0.8rem', color: colors.inkLight }}>Listening Minutes</div>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: '24px', alignItems: 'center', padding: '10px 0', borderTop: `1px solid ${colors.rule}`, marginTop: '8px' }}>
                                    <div style={{
                                        width: '64px',
                                        height: '64px',
                                        borderRadius: '50%',
                                        background: colors.paperDarker,
                                        border: `2px solid ${isDark ? '#fff' : '#000'}`,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}>
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path d="M9 18V5l12-2v13" />
                                            <circle cx="6" cy="18" r="3" />
                                            <circle cx="18" cy="16" r="3" />
                                        </svg>
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '2rem', fontWeight: 800, color: colors.ink }}>{analytics.totalPlays}</div>
                                        <div style={{ fontSize: '0.8rem', color: colors.inkLight }}>Total Songs Played</div>
                                    </div>
                                </div>
                            </div>

                            {/* Top Artists Card */}
                            <div className="ske-card ske-textured" style={cardStyle}>
                                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 16px 0', borderBottom: `1px solid ${colors.rule}`, paddingBottom: '8px' }}>
                                    Top Artists
                                </h3>
                                {analytics.topArtists.length === 0 ? (
                                    <p style={{ fontSize: '0.9rem', color: colors.inkLight }}>No artist plays logged yet.</p>
                                ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                        {analytics.topArtists.map((artist, idx) => (
                                            <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                    <span style={{ fontFamily: fonts.mono, fontSize: '0.8rem', color: colors.accent, fontWeight: 700 }}>#{idx + 1}</span>
                                                    <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{artist.artistName}</span>
                                                </div>
                                                <span style={{ fontSize: '0.75rem', color: colors.inkLight }}>{artist.playCount} plays</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Top Songs Card */}
                            <div className="ske-card ske-textured" style={cardStyle}>
                                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 16px 0', borderBottom: `1px solid ${colors.rule}`, paddingBottom: '8px' }}>
                                    Top Songs
                                </h3>
                                {analytics.topSongs.length === 0 ? (
                                    <p style={{ fontSize: '0.9rem', color: colors.inkLight }}>No song plays logged yet.</p>
                                ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                        {analytics.topSongs.map((song, idx) => (
                                            <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', minWidth: 0, flex: 1 }}>
                                                    <span style={{ fontFamily: fonts.mono, fontSize: '0.8rem', color: colors.accent, fontWeight: 700 }}>#{idx + 1}</span>
                                                    <div style={{ minWidth: 0, flex: 1 }}>
                                                        <div style={{ fontSize: '0.85rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{song.songName}</div>
                                                        <div style={{ fontSize: '0.72rem', color: colors.inkLight, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{song.artistName}</div>
                                                    </div>
                                                </div>
                                                <span style={{ fontSize: '0.75rem', color: colors.inkLight, flexShrink: 0, marginLeft: '12px' }}>{song.playCount} plays</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                        </div>
                    </section>
                )}

                {/* Sleep Timer */}
                <section style={{ marginBottom: isMobile ? '20px' : '30px' }}>
                    <h2 style={{ fontSize: isMobile ? '1.15rem' : 'clamp(1.2rem,3vw,1.5rem)', fontWeight: '700', marginBottom: '16px', fontFamily: fonts.display }}>
                        Sleep Timer
                    </h2>
                    <div className="ske-card ske-textured" style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <p style={{ color: colors.inkLight, fontSize: '0.88rem', margin: 0 }}>
                            Automatically pause playback after a set duration. Perfect for falling asleep to music.
                        </p>
                        
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                            {[5, 15, 30, 45, 60].map(m => {
                                const isActive = sleepTimerType === 'time' && Math.round(sleepTimerTimeLeft / 60) === m
                                return (
                                    <button
                                        key={m}
                                        onClick={() => setSleepTimer(m)}
                                        style={{
                                            padding: '8px 16px',
                                            borderRadius: '20px',
                                            background: isActive ? colors.accent : colors.paperDarker,
                                            color: isActive ? '#fff' : colors.ink,
                                            border: `1px solid ${isActive ? colors.accent : colors.rule}`,
                                            fontWeight: 600,
                                            fontSize: '0.85rem',
                                            cursor: 'pointer',
                                            transition: 'all 0.2s ease'
                                        }}
                                    >
                                        {m} Min
                                    </button>
                                )
                            })}
                            
                            <button
                                onClick={() => setSleepTimer('ended')}
                                style={{
                                    padding: '8px 16px',
                                    borderRadius: '20px',
                                    background: sleepTimerType === 'track-end' ? colors.accent : colors.paperDarker,
                                    color: sleepTimerType === 'track-end' ? '#fff' : colors.ink,
                                    border: `1px solid ${sleepTimerType === 'track-end' ? colors.accent : colors.rule}`,
                                    fontWeight: 600,
                                    fontSize: '0.85rem',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s ease'
                                }}
                            >
                                End of Track
                            </button>

                            {sleepTimerType && (
                                <button
                                    onClick={() => setSleepTimer(null)}
                                    style={{
                                        padding: '8px 16px',
                                        borderRadius: '20px',
                                        background: 'rgba(239, 68, 68, 0.1)',
                                        color: '#FF6B6B',
                                        border: '1px solid rgba(239, 68, 68, 0.2)',
                                        fontWeight: 600,
                                        fontSize: '0.85rem',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s ease'
                                    }}
                                >
                                    Cancel Timer
                                </button>
                            )}
                        </div>

                        {sleepTimerType === 'time' && sleepTimerTimeLeft !== null && (
                            <div style={{
                                fontSize: '0.9rem',
                                fontWeight: 700,
                                color: colors.accent,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                background: colors.paperDarker,
                                padding: '10px 16px',
                                borderRadius: '8px',
                                width: 'fit-content'
                            }}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                    <circle cx="12" cy="12" r="10" />
                                    <polyline points="12 6 12 12 16 14" />
                                </svg>
                                Pausing in {Math.floor(sleepTimerTimeLeft / 60)}:{(sleepTimerTimeLeft % 60).toString().padStart(2, '0')}
                            </div>
                        )}
                        
                        {sleepTimerType === 'track-end' && (
                            <div style={{
                                fontSize: '0.9rem',
                                fontWeight: 700,
                                color: colors.accent,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                background: colors.paperDarker,
                                padding: '10px 16px',
                                borderRadius: '8px',
                                width: 'fit-content'
                            }}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                    <path d="M12 2A10 10 0 0 0 2 12a10 10 0 0 0 10 10a10 10 0 0 0 10-10A10 10 0 0 0 12 2m0 18a8 8 0 0 1-8-8a8 8 0 0 1 8-8a8 8 0 0 1 8 8a8 8 0 0 1-8 8" />
                                    <polygon points="10 8 16 12 10 16 10 8" />
                                </svg>
                                Pausing at the end of the current track
                            </div>
                        )}
                    </div>
                </section>

                {/* Profile & Cloud Synchronization */}
                {currentUser && (
                    <section style={{ marginBottom: isMobile ? '20px' : '30px' }}>
                        <h2 style={{ fontSize: isMobile ? '1.15rem' : 'clamp(1.2rem,3vw,1.5rem)', fontWeight: '700', marginBottom: '16px', fontFamily: fonts.display }}>
                            Profile &amp; Cloud Backup
                        </h2>
                        
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            <form onSubmit={handleUpdateProfile} className="ske-card ske-textured" style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, borderBottom: `1px solid ${colors.rule}`, paddingBottom: '8px' }}>
                                    Edit Profile
                                </h3>
                                
                                <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: '20px', alignItems: isMobile ? 'flex-start' : 'center' }}>
                                    <div style={{
                                        width: '80px',
                                        height: '80px',
                                        borderRadius: '50%',
                                        background: avatarColor,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: '#fff',
                                        fontWeight: 800,
                                        fontSize: '1.8rem',
                                        fontFamily: fonts.mono,
                                        boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
                                        flexShrink: 0,
                                        textTransform: 'uppercase'
                                    }}>
                                        {(displayName || currentUser.username).substring(0, 2)}
                                    </div>
                                    
                                    <div style={{ flex: 1, width: '100%', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: colors.inkLight, marginBottom: '6px' }}>
                                                Display Name
                                            </label>
                                            <input
                                                type="text"
                                                value={displayName}
                                                onChange={(e) => setDisplayName(e.target.value)}
                                                placeholder="e.g. John Doe"
                                                style={inputStyle}
                                            />
                                        </div>
                                        
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: colors.inkLight, marginBottom: '6px' }}>
                                                Bio / Tagline
                                            </label>
                                            <input
                                                type="text"
                                                value={bio}
                                                onChange={(e) => setBio(e.target.value)}
                                                placeholder="e.g. Audiophile, music lover"
                                                style={inputStyle}
                                            />
                                        </div>
                                    </div>
                                </div>
                                
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: colors.inkLight, marginBottom: '8px' }}>
                                        Choose Avatar Theme Gradient
                                    </label>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                                        {presetGradients.map((g, idx) => {
                                            const isSelected = avatarColor === g.value
                                            return (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => setAvatarColor(g.value)}
                                                    style={{
                                                        width: '36px',
                                                        height: '36px',
                                                        borderRadius: '50%',
                                                        background: g.value,
                                                        border: isSelected ? `3px solid ${colors.accent}` : `2px solid transparent`,
                                                        boxShadow: isSelected ? `0 0 12px ${colors.accent}` : 'none',
                                                        cursor: 'pointer',
                                                        transform: isSelected ? 'scale(1.1)' : 'scale(1)',
                                                        transition: 'all 0.2s ease'
                                                    }}
                                                    title={g.name}
                                                />
                                            )
                                        })}
                                    </div>
                                </div>
                                
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '4px' }}>
                                    <button
                                        type="submit"
                                        disabled={isUpdatingProfile}
                                        style={{
                                            ...btnRaisedStyle,
                                            padding: '8px 20px',
                                            fontSize: '13px',
                                            width: 'auto'
                                        }}
                                    >
                                        {isUpdatingProfile ? 'Saving...' : 'Save Profile'}
                                    </button>
                                    
                                    {profileMessage && (
                                        <span style={{ fontSize: '0.85rem', color: profileMessage.includes('successfully') ? '#1DB954' : '#FF6B6B', fontWeight: 600 }}>
                                            {profileMessage}
                                        </span>
                                    )}
                                </div>
                            </form>
                            
                            <div className="ske-card ske-textured" style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, borderBottom: `1px solid ${colors.rule}`, paddingBottom: '8px' }}>
                                    Cloud Backup Status
                                </h3>
                                <p style={{ color: colors.inkLight, fontSize: '0.88rem', margin: 0 }}>
                                    Your audio equalizer presets, DSP gains, reverb effects, crossfade configurations, and visualizer choices are automatically backed up to Saafy cloud.
                                </p>
                                
                                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                    <button
                                        type="button"
                                        onClick={handleForceSyncSettings}
                                        disabled={isSyncingCloud}
                                        style={{
                                            ...btnSecondaryStyle,
                                            padding: '8px 16px',
                                            fontSize: '13px',
                                            width: 'auto'
                                        }}
                                    >
                                        {isSyncingCloud ? 'Syncing...' : 'Force Cloud Backup Now'}
                                    </button>
                                    
                                    <span style={{ fontSize: '0.85rem', color: syncMessage.includes('successfully') ? '#1DB954' : colors.inkLight }}>
                                        {syncMessage || 'Cloud Sync Active (Auto backup on changes)'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </section>
                )}

                {/* Data Management */}
                <section style={{ marginBottom: '30px' }}>
                    <h2 style={{ fontSize: isMobile ? '1.15rem' : 'clamp(1.2rem,3vw,1.5rem)', fontWeight: '700', marginBottom: isMobile ? '14px' : '20px', fontFamily: fonts.display }}>
                        Data &amp; Privacy
                    </h2>
                    <div 
                        className="ske-card ske-textured"
                        style={{
                            ...cardStyle,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px'
                        }}
                    >
                        <button
                            onClick={handleExportData}
                            className="ske-raised-xs ske-spring-btn"
                            style={{ ...btnSecondaryStyle }}
                        >
                            Export My Data
                        </button>

                        {!showClearConfirm ? (
                            <button
                                onClick={() => setShowClearConfirm(true)}
                                className="ske-raised-xs ske-spring-btn"
                                style={{ ...btnDangerStyle }}
                            >
                                Clear All Cache
                            </button>
                        ) : (
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', padding: '10px 12px', background: 'rgba(239, 68, 68, 0.08)', borderRadius: '10px', border: '1px solid rgba(239, 68, 68, 0.15)' }}>
                                <span style={{ fontSize: '13px', color: '#FF6B6B', fontWeight: 600, fontFamily: fonts.primary }}>Confirm clear?</span>
                                <button
                                    onClick={handleClearCache}
                                    className="ske-raised-xs"
                                    style={{ ...btnDangerStyle, padding: '6px 12px', fontSize: '12px' }}
                                >
                                    Yes, Clear
                                </button>
                                <button
                                    onClick={() => setShowClearConfirm(false)}
                                    className="ske-raised-xs"
                                    style={{ ...btnSecondaryStyle, padding: '6px 12px', fontSize: '12px' }}
                                >
                                    Cancel
                                </button>
                            </div>
                        )}
                    </div>
                </section>

                {/* Save Button */}
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <button
                        onClick={saveSettings}
                        disabled={isSaving}
                        className="ske-raised ske-spring-btn"
                        style={{
                            padding: '14px 36px',
                            background: `linear-gradient(145deg, ${colors.accent} 0%, ${isDark ? '#F0956C' : '#A84030'} 100%)`,
                            color: '#fff',
                            border: '1px solid rgba(255,255,255,0.22)',
                            borderRadius: '12px',
                            cursor: isSaving ? 'not-allowed' : 'pointer',
                            fontSize: '16px',
                            fontWeight: '600',
                            fontFamily: fonts.primary,
                            opacity: isSaving ? 0.6 : 1,
                            textShadow: '0 1px 2px rgba(0,0,0,0.25)',
                        }}
                    >
                        {isSaving ? 'Saving...' : 'Save Settings'}
                    </button>

                    {savedMessage && (
                        <span style={{
                            color: savedMessage.includes('success') ? '#1DB954' : '#FF4F4F',
                            fontSize: '14px',
                            fontWeight: '500'
                        }}>
                            {savedMessage}
                        </span>
                    )}
                </div>
            </div>
        </div>
    )
}
