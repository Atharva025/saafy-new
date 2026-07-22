import { useState, useEffect } from 'react'
import { useResponsive } from '@/hooks/useResponsive'
import { useTheme } from '@/context/ThemeContext'
import { usePlayer } from '@/context/PlayerContext'
import { safeGetStorage, safeSetStorage } from '@/lib/security'

export default function KeyboardShortcuts() {
    const { isMobile } = useResponsive()
    if (isMobile) return null
    const { colors, fonts, isDark } = useTheme()
    const { 
        togglePlay, 
        handleNext, 
        handlePrevious, 
        currentSong, 
        progress, 
        duration, 
        seekTo, 
        volume, 
        setVolume, 
        toggleLikeSong, 
        toggleShuffle,
        shuffleMode
    } = usePlayer()
    const [isVisible, setIsVisible] = useState(false)
    const [lastKey, setLastKey] = useState(null)

    useEffect(() => {
        // Show hints on first load
        const hasSeenHints = safeGetStorage('keyboard_hints_seen', false)
        if (!hasSeenHints && currentSong) {
            const timer1 = setTimeout(() => setIsVisible(true), 2000)
            const timer2 = setTimeout(() => {
                setIsVisible(false)
                safeSetStorage('keyboard_hints_seen', true)
            }, 8000)
            return () => {
                clearTimeout(timer1)
                clearTimeout(timer2)
            }
        }
    }, [currentSong])

    useEffect(() => {
        const handleKeyDown = (e) => {
            // Ignore if user is typing in an input, textarea, or contenteditable
            if (e.target.tagName === 'INPUT' || 
                e.target.tagName === 'TEXTAREA' || 
                e.target.isContentEditable) return

            switch (e.key.toLowerCase()) {
                case ' ':
                    e.preventDefault()
                    togglePlay()
                    setLastKey('space')
                    break
                case 'arrowright':
                    e.preventDefault()
                    if (currentSong && duration) {
                        seekTo(Math.min(duration, progress + 10))
                        setLastKey('arrowright')
                    }
                    break
                case 'arrowleft':
                    e.preventDefault()
                    if (currentSong) {
                        seekTo(Math.max(0, progress - 10))
                        setLastKey('arrowleft')
                    }
                    break
                case 'arrowup':
                    e.preventDefault()
                    setVolume(Math.min(1, volume + 0.05))
                    setLastKey('arrowup')
                    break
                case 'arrowdown':
                    e.preventDefault()
                    setVolume(Math.max(0, volume - 0.05))
                    setLastKey('arrowdown')
                    break
                case 'l':
                    e.preventDefault()
                    if (currentSong) {
                        toggleLikeSong(currentSong)
                        setLastKey('l')
                    }
                    break
                case 's':
                    e.preventDefault()
                    toggleShuffle()
                    setLastKey('s')
                    break
                case 'n':
                    e.preventDefault()
                    handleNext()
                    setLastKey('n')
                    break
                case 'p':
                    e.preventDefault()
                    handlePrevious()
                    setLastKey('p')
                    break
                case '?':
                    e.preventDefault()
                    setIsVisible(prev => !prev)
                    break
            }

            // Flash the indicator briefly on valid actions
            const keyTrigger = e.key.toLowerCase()
            if ([' ', 'l', 's', 'n', 'p', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(keyTrigger)) {
                setIsVisible(true)
                const flashTimer = setTimeout(() => setIsVisible(false), 1500)
                return () => clearTimeout(flashTimer)
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [togglePlay, handleNext, handlePrevious, currentSong, progress, duration, seekTo, volume, setVolume, toggleLikeSong, toggleShuffle])

    if (!currentSong) return null

    return (
        <>
            {/* Floating hint indicator */}
            <div
                style={{
                    position: 'fixed',
                    bottom: '120px',
                    right: '20px',
                    zIndex: 90,
                    opacity: isVisible ? 1 : 0,
                    transform: isVisible ? 'translateX(0)' : 'translateX(20px)',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    pointerEvents: isVisible ? 'auto' : 'none',
                }}
            >
                <div
                    className="ske-float ske-textured"
                    style={{
                        background: isDark ? 'rgba(20, 17, 15, 0.94)' : 'rgba(255, 253, 250, 0.97)',
                        backdropFilter: 'blur(32px) saturate(200%)',
                        WebkitBackdropFilter: 'blur(32px) saturate(200%)',
                        border: `1px solid ${isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.92)'}`,
                        borderRadius: '18px',
                        padding: '18px 22px',
                        minWidth: '268px',
                        boxShadow: isDark 
                            ? '0 24px 56px rgba(0,0,0,0.6), 0 8px 24px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.12)' 
                            : '0 20px 48px rgba(26,22,20,0.15), 0 6px 20px rgba(26,22,20,0.08), inset 0 1.5px 0 #ffffff',
                    }}
                >
                    <div
                        style={{
                            fontFamily: fonts.primary,
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            color: colors.accent,
                            marginBottom: '12px',
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                        }}
                    >
                        Keyboard Shortcuts
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <ShortcutRow
                            keys={['Space']}
                            label="Play / Pause"
                            colors={colors}
                            fonts={fonts}
                            isDark={isDark}
                            isActive={lastKey === 'space'}
                        />
                        <ShortcutRow
                            keys={['N']}
                            label="Next Track"
                            colors={colors}
                            fonts={fonts}
                            isDark={isDark}
                            isActive={lastKey === 'n'}
                        />
                        <ShortcutRow
                            keys={['P']}
                            label="Previous Track"
                            colors={colors}
                            fonts={fonts}
                            isDark={isDark}
                            isActive={lastKey === 'p'}
                        />
                        <ShortcutRow
                            keys={['←', '→']}
                            label="Seek ±10s"
                            colors={colors}
                            fonts={fonts}
                            isDark={isDark}
                            isActive={lastKey === 'arrowleft' || lastKey === 'arrowright'}
                        />
                        <ShortcutRow
                            keys={['↑', '↓']}
                            label="Volume ±5%"
                            colors={colors}
                            fonts={fonts}
                            isDark={isDark}
                            isActive={lastKey === 'arrowup' || lastKey === 'arrowdown'}
                        />
                        <ShortcutRow
                            keys={['L']}
                            label="Like current track"
                            colors={colors}
                            fonts={fonts}
                            isDark={isDark}
                            isActive={lastKey === 'l'}
                        />
                        <ShortcutRow
                            keys={['S']}
                            label="Toggle Shuffle"
                            colors={colors}
                            fonts={fonts}
                            isDark={isDark}
                            isActive={lastKey === 's'}
                        />
                        <ShortcutRow
                            keys={['?']}
                            label="Toggle Hints"
                            colors={colors}
                            fonts={fonts}
                            isDark={isDark}
                        />
                    </div>

                    <button
                        onClick={() => setIsVisible(false)}
                        style={{
                            marginTop: '12px',
                            width: '100%',
                            padding: '8px',
                            background: 'transparent',
                            border: `1px solid ${colors.rule}`,
                            borderRadius: '8px',
                            color: colors.inkMuted,
                            fontFamily: fonts.mono,
                            fontSize: '0.7rem',
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.background = colors.paperDark
                            e.currentTarget.style.color = colors.ink
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent'
                            e.currentTarget.style.color = colors.inkMuted
                        }}
                    >
                        Got it
                    </button>
                </div>
            </div>

            {/* Small persistent indicator */}
            {!isVisible && (
                <button
                    onClick={() => setIsVisible(true)}
                    className="ske-raised-xs"
                    style={{
                        position: 'fixed',
                        bottom: '120px',
                        right: '20px',
                        zIndex: 90,
                        width: '40px',
                        height: '40px',
                        borderRadius: '12px',
                        background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                        border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        color: colors.inkMuted,
                        backdropFilter: 'blur(12px)',
                        transition: 'all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
                    }}
                    onMouseEnter={(e) => {
                        e.currentTarget.style.color = colors.accent
                        e.currentTarget.style.transform = 'scale(1.1)'
                    }}
                    onMouseLeave={(e) => {
                        e.currentTarget.style.color = colors.inkMuted
                        e.currentTarget.style.transform = 'scale(1)'
                    }}
                    title="Keyboard shortcuts"
                >
                    <span style={{ fontFamily: fonts.mono, fontSize: '1.2rem', fontWeight: 600 }}>?</span>
                </button>
            )}
        </>
    )
}

function ShortcutRow({ keys, label, colors, fonts, isActive, isDark }) {
    return (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                opacity: isActive ? 1 : 0.8,
                transform: isActive ? 'scale(1.02)' : 'scale(1)',
                transition: 'all 0.2s',
            }}
        >
            <div style={{ display: 'flex', gap: '4px' }}>
                {keys.map((key, i) => (
                    <kbd
                        key={i}
                        className="ske-text-raised"
                        style={{
                            padding: '4px 8px',
                            background: isActive ? `${colors.accent}22` : colors.paperDark,
                            border: `1px solid ${isActive ? colors.accent : (isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.85)')}`,
                            borderBottom: isActive ? `3px solid ${colors.accent}` : `3px solid ${isDark ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.12)'}`,
                            borderRadius: '6px',
                            fontFamily: fonts.mono,
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            color: isActive ? colors.accent : colors.ink,
                            minWidth: '28px',
                            textAlign: 'center',
                            boxShadow: isActive 
                                ? `0 2px 8px ${colors.accent}32` 
                                : `0 2px 4px var(--ske-shadow), inset 0 1px 0 var(--ske-inner-highlight)`,
                            transition: 'all 0.2s',
                        }}
                    >
                        {key}
                    </kbd>
                ))}
            </div>
            <span
                style={{
                    fontFamily: fonts.primary,
                    fontSize: '0.75rem',
                    color: isActive ? colors.ink : colors.inkLight,
                    fontWeight: isActive ? 600 : 400,
                    transition: 'all 0.2s',
                }}
            >
                {label}
            </span>
        </div>
    )
}
