import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { usePlayer } from '@/context/PlayerContext'
import { useTheme } from '@/context/ThemeContext'
import { useResponsive } from '@/hooks/useResponsive'
import { adjustColorForTheme, formatDuration } from '@/lib/utils'
import AudioVisualizer from './AudioVisualizer'
import Tooltip from './Tooltip'
import DSPPanel from './DSPPanel'
import AIAssistantModal from './AIAssistantModal'
import { Sparkles, Sliders } from 'lucide-react'
import {
    ChevronDown,
    Play,
    Pause,
    SkipBack,
    SkipForward,
    Shuffle,
    Repeat,
    Repeat1,
    Volume2,
    VolumeX,
    Volume1,
    Music2,
    Search,
    X,
    Mic2,
    ListMusic,
    Heart,
    Zap,
    Disc3,
    Trash2,
    Clock,
    GripVertical
} from 'lucide-react'
import { Client, parseLocalLyrics } from 'lrclib-api'
import { IMMERSIVE_PLAYER_STYLES } from './immersive-player/immersivePlayerStyles'

const client = new Client()

// ─────────────────────────────────────────────────────────────
// UTILITIES
// ─────────────────────────────────────────────────────────────
const fmt = (s) => {
    if (!s || isNaN(s)) return '0:00'
    const m = Math.floor(s / 60)
    const sec = Math.floor(s % 60)
    return `${m}:${sec.toString().padStart(2, '0')}`
}

function PremiumIconBtn({ onClick, title, size = 40, children, accent }) {
    return (
        <button
            type="button"
            className="immersive-icon-btn"
            onClick={onClick}
            title={title}
            style={{
                width: size,
                height: size,
                minWidth: size,
                borderRadius: '50%',
                border: accent ? '1px solid rgba(255,255,255,0.14)' : '1px solid rgba(255,255,255,0.1)',
                background: accent ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.05)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                color: accent ? accent : 'rgba(255,255,255,0.88)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
            }}
        >
            {children}
        </button>
    )
}

// ─────────────────────────────────────────────────────────────
// SKEUOMORPHIC RAISED BUTTON
// Physically raised button with highlight top / shadow bottom.
// Inverts (sinks) on press.
// ─────────────────────────────────────────────────────────────
function SkeuoBtn({ onClick, title, active, activeColor, size = 42, children, circle = true, large = false }) {
    const [pressed, setPressed] = useState(false)
    const [hov, setHov] = useState(false)

    const radius = circle ? '50%' : large ? '14px' : '10px'

    const raisedShadow = `
        2px 3px 8px rgba(0,0,0,0.55),
        -1px -1px 4px rgba(255,255,255,0.06),
        inset 0 1px 1px rgba(255,255,255,0.14),
        inset 0 -1px 2px rgba(0,0,0,0.35)
    `
    const pressedShadow = `
        0 1px 2px rgba(0,0,0,0.6),
        inset 2px 3px 8px rgba(0,0,0,0.6),
        inset -1px -1px 3px rgba(255,255,255,0.04)
    `

    const baseBg = active
        ? `linear-gradient(145deg, ${activeColor}cc 0%, ${activeColor}88 100%)`
        : `linear-gradient(155deg,
            rgba(255,255,255,0.14) 0%,
            rgba(255,255,255,0.07) 40%,
            rgba(0,0,0,0.18) 100%
          )`

    const hovBg = active
        ? `linear-gradient(145deg, ${activeColor}ee 0%, ${activeColor}aa 100%)`
        : `linear-gradient(155deg,
            rgba(255,255,255,0.20) 0%,
            rgba(255,255,255,0.10) 40%,
            rgba(0,0,0,0.15) 100%
          )`

    return (
        <button
            onClick={onClick}
            title={title}
            onMouseEnter={() => setHov(true)}
            onMouseLeave={() => { setHov(false); setPressed(false) }}
            onMouseDown={() => setPressed(true)}
            onMouseUp={() => setPressed(false)}
            style={{
                width: `${size}px`,
                height: `${size}px`,
                minWidth: `${size}px`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: radius,
                border: pressed
                    ? '1px solid rgba(0,0,0,0.45)'
                    : '1px solid rgba(255,255,255,0.10)',
                background: pressed ? 'rgba(0,0,0,0.25)' : (hov ? hovBg : baseBg),
                boxShadow: pressed ? pressedShadow : raisedShadow,
                cursor: 'pointer',
                color: active ? '#fff' : (hov ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.65)'),
                transition: pressed ? 'none' : 'all 0.15s ease',
                transform: pressed ? 'scale(0.94)' : 'scale(1)',
                backdropFilter: 'blur(4px)',
                WebkitBackdropFilter: 'blur(4px)',
                outline: 'none',
                position: 'relative',
                overflow: 'hidden'
            }}
        >
            {/* Gloss sheen — top half highlight */}
            {!pressed && (
                <div style={{
                    position: 'absolute',
                    top: 0, left: 0, right: 0,
                    height: '50%',
                    borderRadius: `${radius} ${radius} 0 0`,
                    background: 'linear-gradient(to bottom, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.01) 100%)',
                    pointerEvents: 'none'
                }} />
            )}
            {children}
        </button>
    )
}

// ─────────────────────────────────────────────────────────────
// SKEUOMORPHIC PROGRESS TRACK
// Recessed black track with a polished chrome knob fader cap.
// ─────────────────────────────────────────────────────────────
function SkeuoProgress({ progress, duration, seekTo, accentColor }) {
    const trackRef = useRef(null)
    const [dragging, setDragging] = useState(false)
    const [hov, setHov] = useState(false)
    const pct = Math.max(0, Math.min(1, progress / (duration || 1)))

    const seek = useCallback((e) => {
        if (!trackRef.current) return
        const rect = trackRef.current.getBoundingClientRect()
        const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
        seekTo(x * (duration || 0))
    }, [duration, seekTo])

    const onMove = useCallback((e) => { if (dragging) seek(e) }, [dragging, seek])
    const onUp = useCallback(() => setDragging(false), [])

    useEffect(() => {
        if (dragging) {
            window.addEventListener('mousemove', onMove)
            window.addEventListener('mouseup', onUp)
        }
        return () => {
            window.removeEventListener('mousemove', onMove)
            window.removeEventListener('mouseup', onUp)
        }
    }, [dragging, onMove, onUp])

    return (
        <div style={{ width: '100%', userSelect: 'none' }}>
            <div
                ref={trackRef}
                onMouseEnter={() => setHov(true)}
                onMouseLeave={() => setHov(false)}
                onMouseDown={(e) => { setDragging(true); seek(e) }}
                style={{
                    width: '100%',
                    height: '20px',
                    position: 'relative',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                }}
            >
                <div
                    style={{
                        width: '100%',
                        height: '8px',
                        borderRadius: '999px',
                        position: 'relative',
                        background: 'rgba(0,0,0,0.42)',
                        boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.65), 0 1px 0 rgba(255,255,255,0.06)',
                        border: '1px solid rgba(0,0,0,0.35)',
                    }}
                >
                    <div
                        style={{
                            position: 'absolute',
                            left: 2, top: 2, bottom: 2,
                            width: `calc(${pct * 100}% - 4px)`,
                            maxWidth: 'calc(100% - 4px)',
                            borderRadius: '999px',
                            background: `linear-gradient(90deg, ${accentColor}88, ${accentColor})`,
                            boxShadow: `inset 0 1px 0 rgba(255,255,255,0.25), 0 0 12px ${accentColor}44`,
                            transition: dragging ? 'none' : 'width 0.1s linear',
                        }}
                    />
                    <div
                        style={{
                            position: 'absolute',
                            top: '50%',
                            left: `${pct * 100}%`,
                            transform: hov || dragging ? 'translate(-50%, -50%) scale(1.08)' : 'translate(-50%, -50%)',
                            width: '14px',
                            height: '14px',
                            borderRadius: '50%',
                            background: 'linear-gradient(155deg, #f5f5f5 0%, #c8c8c8 55%, #a0a0a0 100%)',
                            border: '1px solid rgba(255,255,255,0.35)',
                            boxShadow: `0 2px 8px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.85), 0 0 0 2px ${accentColor}30`,
                            transition: 'transform 150ms ease',
                            pointerEvents: 'none',
                        }}
                    />
                </div>
            </div>

            {/* Time stamps */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: '2px',
                fontSize: '11px',
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '0.02em',
                color: 'rgba(255,255,255,0.42)',
                fontWeight: '500',
                fontFamily: 'inherit',
            }}>
                <span>{fmt(progress)}</span>
                <span>-{fmt(duration - progress)}</span>
            </div>
        </div>
    )
}

// ─────────────────────────────────────────────────────────────
// SKEUOMORPHIC VOLUME KNOB (horizontal fader)
// ─────────────────────────────────────────────────────────────
function SkeuoVolume({ volume, setVolume, accentColor }) {
    const trackRef = useRef(null)
    const [dragging, setDragging] = useState(false)
    const [hov, setHov] = useState(false)

    const seek = useCallback((e) => {
        if (!trackRef.current) return
        const rect = trackRef.current.getBoundingClientRect()
        const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
        setVolume(x)
    }, [setVolume])

    const onMove = useCallback((e) => { if (dragging) seek(e) }, [dragging, seek])
    const onUp = useCallback(() => setDragging(false), [])

    useEffect(() => {
        if (dragging) {
            window.addEventListener('mousemove', onMove)
            window.addEventListener('mouseup', onUp)
        }
        return () => {
            window.removeEventListener('mousemove', onMove)
            window.removeEventListener('mouseup', onUp)
        }
    }, [dragging, onMove, onUp])

    const vol = Math.max(0, Math.min(1, volume))

    return (
        <div
            style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', userSelect: 'none' }}
            onMouseEnter={() => setHov(true)}
            onMouseLeave={() => setHov(false)}
        >
            <button
                onClick={() => setVolume(vol > 0 ? 0 : 0.75)}
                style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: 'rgba(255,255,255,0.45)', padding: 0, flexShrink: 0,
                    display: 'flex', alignItems: 'center', transition: 'color 0.15s'
                }}
            >
                {vol === 0 ? <VolumeX size={15} /> : vol < 0.4 ? <Volume1 size={15} /> : <Volume2 size={15} />}
            </button>

            <div
                ref={trackRef}
                onMouseDown={(e) => { setDragging(true); seek(e) }}
                style={{
                    flex: 1,
                    height: '16px',
                    position: 'relative',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                }}
            >
                <div
                    style={{
                        width: '100%',
                        height: '7px',
                        borderRadius: '999px',
                        position: 'relative',
                        background: 'rgba(0,0,0,0.4)',
                        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.6), 0 1px 0 rgba(255,255,255,0.05)',
                        border: '1px solid rgba(0,0,0,0.32)',
                    }}
                >
                    <div
                        style={{
                            position: 'absolute',
                            left: 2, top: 2, bottom: 2,
                            width: `calc(${vol * 100}% - 4px)`,
                            maxWidth: 'calc(100% - 4px)',
                            borderRadius: '999px',
                            background: 'linear-gradient(90deg, rgba(255,255,255,0.35), rgba(255,255,255,0.72))',
                            transition: dragging ? 'none' : 'width 0.08s linear',
                        }}
                    />
                    <div
                        style={{
                            position: 'absolute',
                            top: '50%',
                            left: `${vol * 100}%`,
                            transform: hov || dragging ? 'translate(-50%, -50%) scale(1.08)' : 'translate(-50%, -50%)',
                            width: '11px',
                            height: '11px',
                            borderRadius: '50%',
                            background: 'linear-gradient(155deg, #eee, #aaa)',
                            border: '1px solid rgba(255,255,255,0.3)',
                            boxShadow: '0 2px 6px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.75)',
                            pointerEvents: 'none',
                        }}
                    />
                </div>
            </div>

            <Volume2 size={14} color="rgba(255,255,255,0.35)" />
        </div>
    )
}

// ─────────────────────────────────────────────────────────────
// GLASSY PANEL — base glass container
// ─────────────────────────────────────────────────────────────
function GlassPanel({ children, style = {}, accentColor, screws = false, accentLine = true }) {
    const screwPositions = [
        { top: 10, left: 10 },
        { top: 10, right: 10 },
        { bottom: 10, left: 10 },
        { bottom: 10, right: 10 },
    ]
    return (
        <div style={{
            position: 'relative',
            overflow: 'hidden',
            background: `linear-gradient(155deg,
                rgba(255,255,255,0.11) 0%,
                rgba(255,255,255,0.04) 38%,
                rgba(0,0,0,0.18) 100%)`,
            backdropFilter: 'blur(48px) saturate(1.85)',
            WebkitBackdropFilter: 'blur(48px) saturate(1.85)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            boxShadow: `
                0 28px 70px rgba(0, 0, 0, 0.48),
                inset 0 1px 0 rgba(255, 255, 255, 0.14),
                inset 0 -1px 0 rgba(0, 0, 0, 0.22)
            `,
            ...style
        }}>
            {accentLine && accentColor && (
                <div style={{
                    position: 'absolute',
                    top: 0,
                    left: '10%',
                    right: '10%',
                    height: '1px',
                    background: `linear-gradient(90deg, transparent, ${accentColor}77, transparent)`,
                    pointerEvents: 'none',
                    zIndex: 2,
                }} />
            )}
            <div style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(125deg, rgba(255,255,255,0.06) 0%, transparent 42%)',
                pointerEvents: 'none',
                zIndex: 0,
            }} />
            {screws && screwPositions.map((pos, i) => (
                <span key={i} className="immersive-glass-screw" style={pos} />
            ))}
            {children}
        </div>
    )
}

// ─────────────────────────────────────────────────────────────
// LYRICS PANEL
// ─────────────────────────────────────────────────────────────
function LyricsPanel({
    parsedLyrics, activeLyricIndex, isSynced, isLoadingLyrics,
    lyricsError, accentColor, accentRgba, fonts,
    lyricsContainerRef, activeLyricRef,
    showManualSearch, setShowManualSearch,
    manualSearchQuery, setManualSearchQuery,
    handleManualSearch, seekTo, isMobile
}) {
    return (
        <GlassPanel accentColor={accentColor} screws style={{ borderRadius: '20px', display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
            {/* Header */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 22px',
                borderBottom: '1px solid rgba(255,255,255,0.07)',
                flexShrink: 0
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Mic2 size={15} color="rgba(255,255,255,0.55)" />
                    <span style={{
                        fontFamily: fonts?.primary || 'inherit',
                        fontSize: '13px', fontWeight: '600',
                        letterSpacing: '-0.01em',
                        color: 'rgba(255,255,255,0.88)'
                    }}>
                        Lyrics
                    </span>
                    {isSynced && (
                        <div style={{
                            display: 'flex', alignItems: 'center', gap: '4px',
                            background: 'rgba(255,255,255,0.08)',
                            border: '1px solid rgba(255,255,255,0.1)',
                            borderRadius: '999px', padding: '3px 8px'
                        }}>
                            <Zap size={10} color="rgba(255,255,255,0.7)" />
                            <span style={{ fontSize: '10px', fontWeight: '600', color: 'rgba(255,255,255,0.65)', letterSpacing: '0.02em' }}>Synced</span>
                        </div>
                    )}
                </div>
                <button
                    onClick={() => setShowManualSearch(s => !s)}
                    style={{
                        display: 'flex', alignItems: 'center', gap: '5px',
                        padding: '6px 12px', borderRadius: '10px',
                        border: '1px solid rgba(255,255,255,0.1)',
                        background: showManualSearch ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.05)',
                        color: showManualSearch ? '#fff' : 'rgba(255,255,255,0.5)',
                        fontSize: '12px', fontWeight: '500',
                        cursor: 'pointer', transition: 'all 0.2s',
                    }}
                >
                    {showManualSearch ? <X size={11} /> : <Search size={11} />}
                    {showManualSearch ? 'Close' : 'Search'}
                </button>
            </div>

            {/* Manual Search */}
            <AnimatePresence>
                {showManualSearch && (
                    <motion.form
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        onSubmit={handleManualSearch}
                        style={{ overflow: 'hidden', flexShrink: 0 }}
                    >
                        <div style={{
                            display: 'flex', gap: '8px',
                            padding: '12px 20px',
                            borderBottom: '1px solid rgba(255,255,255,0.06)',
                            background: 'rgba(0,0,0,0.2)'
                        }}>
                            <input
                                type="text"
                                value={manualSearchQuery}
                                onChange={e => setManualSearchQuery(e.target.value)}
                                placeholder="Song name…"
                                autoFocus
                                style={{
                                    flex: 1, padding: '9px 14px', borderRadius: '10px',
                                    border: '1px solid rgba(255,255,255,0.1)',
                                    background: 'rgba(0,0,0,0.35)',
                                    color: '#fff', fontSize: '13px', outline: 'none',
                                    boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.5)'
                                }}
                            />
                            <button type="submit" style={{
                                padding: '9px 16px', borderRadius: '10px',
                                border: 'none', background: accentColor,
                                color: '#fff', fontSize: '12px', fontWeight: '700',
                                cursor: 'pointer',
                                boxShadow: `0 4px 12px ${accentColor}55, inset 0 1px 1px rgba(255,255,255,0.2)`
                            }}>Go</button>
                        </div>
                    </motion.form>
                )}
            </AnimatePresence>

            {/* Lyrics scroll area */}
            <div
                ref={lyricsContainerRef}
                style={{
                    flex: 1, overflowY: 'auto', padding: isMobile ? '16px 14px' : '20px 22px',
                    minHeight: 0,
                    scrollbarWidth: 'none',
                    maskImage: 'linear-gradient(to bottom, transparent 0%, black 12%, black 82%, transparent 100%)',
                    WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 12%, black 82%, transparent 100%)'
                }}
            >
                {isLoadingLyrics ? (
                    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '14px' }}>
                        <Disc3 size={36} color={`${accentColor}88`} className="vinyl-spin" />
                        <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: '13px' }}>Fetching lyrics…</span>
                    </div>
                ) : lyricsError ? (
                    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '14px', textAlign: 'center', padding: '20px' }}>
                        <Mic2 size={34} color="rgba(255,255,255,0.1)" />
                        <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '13px', margin: 0, lineHeight: 1.7, maxWidth: '220px' }}>{lyricsError}</p>
                        {!showManualSearch && (
                            <button onClick={() => setShowManualSearch(true)} style={{
                                padding: '8px 16px', borderRadius: '8px',
                                border: `1px solid ${accentColor}55`,
                                background: `${accentColor}18`, color: accentColor,
                                fontSize: '12px', fontWeight: '700', cursor: 'pointer',
                                letterSpacing: '0.04em'
                            }}>Search Manually</button>
                        )}
                    </div>
                ) : parsedLyrics.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        {parsedLyrics.map((lyric, i) => {
                            const isActive = i === activeLyricIndex
                            const isPast = i < activeLyricIndex
                            return (
                                <div
                                    key={i}
                                    ref={isActive ? activeLyricRef : null}
                                    onClick={() => isSynced && seekTo(lyric.time)}
                                    style={{
                                        padding: isActive ? '12px 0' : '8px 0',
                                        cursor: isSynced ? 'pointer' : 'default',
                                        transition: 'all 450ms cubic-bezier(0.16, 1, 0.3, 1)',
                                        transform: isActive ? 'scale(1.02)' : 'scale(1)',
                                        transformOrigin: 'left center',
                                    }}
                                >
                                    <span style={{
                                        fontFamily: fonts?.display || fonts?.primary || 'inherit',
                                        fontSize: isActive ? 'clamp(1.2rem, 2.5vw, 1.6rem)' : 'clamp(0.9rem, 1.65vw, 1.08rem)',
                                        fontWeight: isActive ? '700' : '500',
                                        lineHeight: 1.45,
                                        letterSpacing: isActive ? '-0.02em' : '-0.01em',
                                        color: isActive ? '#fff' : isPast ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.4)',
                                        flex: 1,
                                        display: 'block',
                                    }}>
                                        {lyric.text}
                                    </span>
                                </div>
                            )
                        })}
                        <div style={{ height: '80px' }} />
                    </div>
                ) : (
                    <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.15)', fontSize: '13px' }}>
                        No lyrics loaded.
                    </div>
                )}
            </div>
        </GlassPanel>
    )
}

// ─────────────────────────────────────────────────────────────
// IMMERSIVE QUEUE PANEL
// ─────────────────────────────────────────────────────────────
function ImmersiveQueuePanel({
    queue, currentSong, playSong, removeFromQueue, reorderQueue, clearQueue,
    accentColor, accentRgba, fonts, isMobile
}) {
    const [draggedIndex, setDraggedIndex] = useState(null)
    const [dragOverIndex, setDragOverIndex] = useState(null)

    // Calculate total duration of all songs in queue
    const totalDuration = (Array.isArray(queue) ? queue.reduce((total, song) => total + (Number(song.duration) || 0), 0) : 0) +
        (currentSong ? (Number(currentSong.duration) || 0) : 0)

    const handleDragStart = (e, index) => {
        setDraggedIndex(index)
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', index)
        if (e.currentTarget) e.currentTarget.style.opacity = '0.4'
    }

    const handleDragOver = (e, index) => {
        e.preventDefault()
        if (draggedIndex === index) return
        setDragOverIndex(index)
    }

    const handleDragEnd = (e) => {
        setDraggedIndex(null)
        setDragOverIndex(null)
        if (e.currentTarget) e.currentTarget.style.opacity = '1'
    }

    const handleDrop = (e, index) => {
        e.preventDefault()
        if (draggedIndex === null || draggedIndex === index) return
        reorderQueue(draggedIndex, index)
        setDraggedIndex(null)
        setDragOverIndex(null)
    }

    return (
        <GlassPanel accentColor={accentColor} screws style={{ borderRadius: '20px', display: 'flex', flexDirection: 'column', height: '100%', width: '100%', minWidth: 0, overflow: 'hidden', boxSizing: 'border-box' }}>
            {/* Header */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: isMobile ? '12px 14px' : '14px 20px',
                borderBottom: '1px solid rgba(255,255,255,0.06)',
                flexShrink: 0,
                width: '100%',
                boxSizing: 'border-box'
            }}>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <ListMusic size={14} color={accentColor} style={{ flexShrink: 0 }} />
                        <span style={{
                            fontSize: '11px', fontWeight: '800',
                            letterSpacing: '0.12em', textTransform: 'uppercase',
                            color: 'rgba(255,255,255,0.55)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }}>
                            Up Next
                        </span>
                    </div>
                    <div style={{
                        fontSize: '9px',
                        color: 'rgba(255,255,255,0.3)',
                        marginTop: '3px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        whiteSpace: 'nowrap'
                    }}>
                        <span>{Array.isArray(queue) ? (queue.length + (currentSong ? 1 : 0)) : (currentSong ? 1 : 0)} track{(Array.isArray(queue) ? (queue.length + (currentSong ? 1 : 0)) : (currentSong ? 1 : 0)) !== 1 ? 's' : ''}</span>
                        {((Array.isArray(queue) && queue.length > 0) || currentSong) && (
                            <>
                                <span style={{ opacity: 0.5 }}>•</span>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                                    <Clock size={9} style={{ opacity: 0.7 }} />
                                    {formatDuration(totalDuration)}
                                </span>
                            </>
                        )}
                    </div>
                </div>

                {Array.isArray(queue) && queue.length > 0 && (
                    <button
                        onClick={clearQueue}
                        style={{
                            display: 'flex', alignItems: 'center', gap: '5px',
                            padding: '5px 10px', borderRadius: '8px',
                            border: '1px solid rgba(255,75,75,0.15)',
                            background: 'rgba(255,75,75,0.04)',
                            color: 'rgba(255,107,107,0.8)',
                            fontSize: '11px', fontWeight: '600',
                            cursor: 'pointer', transition: 'all 0.2s',
                            boxShadow: '0 1px 4px rgba(0,0,0,0.25)',
                            flexShrink: 0
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'rgba(255,75,75,0.12)'
                            e.currentTarget.style.color = '#FF6B6B'
                            e.currentTarget.style.borderColor = 'rgba(255,75,75,0.25)'
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'rgba(255,75,75,0.04)'
                            e.currentTarget.style.color = 'rgba(255,107,107,0.8)'
                            e.currentTarget.style.borderColor = 'rgba(255,75,75,0.15)'
                        }}
                    >
                        <Trash2 size={11} />
                        Clear Queue
                    </button>
                )}
            </div>

            {/* List Body */}
            <div style={{
                flex: 1,
                overflowY: 'auto',
                padding: isMobile ? '12px 14px' : '16px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: isMobile ? '12px' : '16px',
                width: '100%',
                minWidth: 0,
                boxSizing: 'border-box'
            }}>
                {/* Now Playing Header Card */}
                {currentSong && (
                    <div style={{ width: '100%', minWidth: 0 }}>
                        <div style={{
                            fontSize: '9px',
                            color: accentColor,
                            textTransform: 'uppercase',
                            letterSpacing: '0.08em',
                            marginBottom: '6px',
                            fontWeight: 800,
                        }}>Now Playing</div>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            padding: '10px 12px',
                            borderRadius: '12px',
                            background: accentRgba(0.06),
                            border: `1px solid ${accentRgba(0.22)}`,
                            boxShadow: `inset 1px 2px 4px rgba(0,0,0,0.35), 0 2px 8px rgba(0,0,0,0.1)`,
                            width: '100%',
                            boxSizing: 'border-box'
                        }}>
                            {/* Album Art */}
                            <div style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '6px',
                                overflow: 'hidden',
                                flexShrink: 0,
                                boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
                            }}>
                                <img
                                    src={currentSong.image?.[2]?.link || currentSong.image?.[1]?.link || currentSong.image?.[0]?.link || ''}
                                    alt=""
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                            </div>

                            {/* Info */}
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{
                                    fontWeight: 700,
                                    fontSize: isMobile ? '0.86rem' : '0.82rem',
                                    color: '#fff',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                }}>{currentSong.name || currentSong.title}</div>
                                <div style={{
                                    fontSize: isMobile ? '0.70rem' : '0.66rem',
                                    color: 'rgba(255,255,255,0.4)',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    marginTop: '1px',
                                }}>{currentSong.primaryArtists || 'Unknown Artist'}</div>
                            </div>

                            {/* Active bouncing bars */}
                            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '2px', height: '10px', marginRight: '4px', flexShrink: 0 }}>
                                {[0.5, 1, 0.4, 0.75].map((h, i) => (
                                    <div
                                        key={i}
                                        style={{
                                            width: '2px',
                                            height: `${h * 100}%`,
                                            background: accentColor,
                                            borderRadius: '1px',
                                            animation: `barBounce 0.75s ease-in-out ${i * 0.13}s infinite alternate`,
                                            transformOrigin: 'bottom',
                                        }}
                                    />
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* Queue Tracks */}
                <div style={{ width: '100%', minWidth: 0 }}>
                    <div style={{
                        fontSize: '9px',
                        color: 'rgba(255,255,255,0.35)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                        marginBottom: '6px',
                        fontWeight: 800,
                    }}>Next Up</div>

                    {(!Array.isArray(queue) || queue.length === 0) ? (
                        <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '36px 12px',
                            gap: '10px',
                            color: 'rgba(255,255,255,0.25)',
                            background: 'rgba(255,255,255,0.015)',
                            borderRadius: '12px',
                            border: `1px dashed rgba(255,255,255,0.08)`,
                            width: '100%',
                            boxSizing: 'border-box'
                        }}>
                            <Music2 size={30} strokeWidth={1.5} style={{ opacity: 0.7 }} />
                            <div style={{
                                fontSize: '0.8rem',
                                fontWeight: 600,
                                color: 'rgba(255,255,255,0.45)'
                            }}>
                                No upcoming songs
                            </div>
                            <div style={{
                                fontSize: '0.66rem',
                                textAlign: 'center',
                                maxWidth: '240px',
                                lineHeight: 1.4,
                                opacity: 0.8,
                            }}>
                                Add songs from discovery or search results to build your list.
                            </div>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%', minWidth: 0 }}>
                            {Array.isArray(queue) && queue.map((song, index) => {
                                const imageUrl = song.image?.[2]?.link || song.image?.[2]?.url ||
                                    song.image?.[1]?.link || song.image?.[1]?.url ||
                                    song.image?.[0]?.link || song.image?.[0]?.url ||
                                    song.imageUrl || ''

                                const isBeingDragged = index === draggedIndex
                                const isDragTarget = index === dragOverIndex

                                return (
                                    <div
                                        key={`${song.id}-${index}`}
                                        draggable={!isMobile ? "true" : "false"}
                                        onDragStart={(e) => !isMobile && handleDragStart(e, index)}
                                        onDragOver={(e) => !isMobile && handleDragOver(e, index)}
                                        onDragEnd={!isMobile && handleDragEnd}
                                        onDrop={(e) => !isMobile && handleDrop(e, index)}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            padding: '8px 10px',
                                            borderRadius: '10px',
                                            border: isBeingDragged
                                                ? `1.5px dashed ${accentColor}`
                                                : isDragTarget
                                                    ? `1.5px solid ${accentColor}`
                                                    : `1px solid transparent`,
                                            background: isBeingDragged
                                                ? 'rgba(255,255,255,0.02)'
                                                : isDragTarget
                                                    ? 'rgba(255,255,255,0.05)'
                                                    : 'transparent',
                                            opacity: isBeingDragged ? 0.5 : 1,
                                            transform: isDragTarget ? 'scale(1.01)' : 'scale(1)',
                                            transition: 'all 200ms cubic-bezier(0.16, 1, 0.3, 1)',
                                            cursor: !isMobile ? 'grab' : 'default',
                                            width: '100%',
                                            boxSizing: 'border-box'
                                        }}
                                        onMouseEnter={(e) => {
                                            if (!isMobile && draggedIndex === null) {
                                                e.currentTarget.style.background = 'rgba(255,255,255,0.04)'
                                                e.currentTarget.style.boxShadow = `inset 0 1px 0 rgba(255,255,255,0.05)`
                                            }
                                        }}
                                        onMouseLeave={(e) => {
                                            if (!isMobile && draggedIndex === null) {
                                                e.currentTarget.style.background = 'transparent'
                                                e.currentTarget.style.boxShadow = 'none'
                                            }
                                        }}
                                    >
                                        {/* Drag handle - Desktop only to save space and avoid scroll blocking on touch screen */}
                                        {!isMobile && (
                                            <div style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: 'rgba(255,255,255,0.3)',
                                                cursor: 'grab',
                                                opacity: 0.6,
                                                transition: 'opacity 0.15s',
                                                flexShrink: 0
                                            }}
                                                onMouseEnter={(e) => e.currentTarget.style.opacity = 1}
                                                onMouseLeave={(e) => e.currentTarget.style.opacity = 0.6}
                                            >
                                                <GripVertical size={14} />
                                            </div>
                                        )}

                                        {/* Album Art */}
                                        <div
                                            onClick={() => playSong(song)}
                                            style={{
                                                width: '38px',
                                                height: '38px',
                                                borderRadius: '6px',
                                                overflow: 'hidden',
                                                flexShrink: 0,
                                                background: 'rgba(255,255,255,0.03)',
                                                position: 'relative',
                                                cursor: 'pointer',
                                                boxShadow: `0 1px 3px rgba(0,0,0,0.3)`,
                                            }}
                                        >
                                            {imageUrl ? (
                                                <img src={imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                            ) : (
                                                <div style={{
                                                    width: '100%',
                                                    height: '100%',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                }}>
                                                    <Music2 size={14} color="rgba(255,255,255,0.2)" />
                                                </div>
                                            )}
                                            <div style={{
                                                position: 'absolute',
                                                inset: 0,
                                                background: 'rgba(0,0,0,0.35)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                opacity: 0,
                                                transition: 'opacity 0.2s',
                                            }}
                                                onMouseEnter={(e) => e.currentTarget.style.opacity = 1}
                                                onMouseLeave={(e) => e.currentTarget.style.opacity = 0}
                                            >
                                                <Play size={12} color="#fff" fill="#fff" />
                                            </div>
                                        </div>

                                        {/* Song Info */}
                                        <div
                                            onClick={() => playSong(song)}
                                            style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
                                        >
                                            <div style={{
                                                fontWeight: 600,
                                                fontSize: isMobile ? '0.86rem' : '0.82rem',
                                                color: '#fff',
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                            }}>{song.name}</div>
                                            <div style={{
                                                fontSize: isMobile ? '0.70rem' : '0.66rem',
                                                color: 'rgba(255,255,255,0.4)',
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                marginTop: '1px',
                                            }}>{song.primaryArtists || 'Unknown Artist'}</div>
                                        </div>

                                        {/* Remove Button */}
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                removeFromQueue(index)
                                            }}
                                            style={{
                                                width: isMobile ? '30px' : '26px',
                                                height: isMobile ? '30px' : '26px',
                                                borderRadius: '6px',
                                                background: 'rgba(255,255,255,0.03)',
                                                border: `1px solid rgba(255,255,255,0.06)`,
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: 'rgba(255,255,255,0.35)',
                                                transition: 'all 0.15s',
                                                flexShrink: 0
                                            }}
                                            onMouseEnter={(e) => {
                                                e.currentTarget.style.background = 'rgba(255,75,75,0.12)'
                                                e.currentTarget.style.color = '#FF6B6B'
                                                e.currentTarget.style.borderColor = 'rgba(255,75,75,0.25)'
                                            }}
                                            onMouseLeave={(e) => {
                                                e.currentTarget.style.background = 'rgba(255,255,255,0.03)'
                                                e.currentTarget.style.color = 'rgba(255,255,255,0.35)'
                                                e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)'
                                            }}
                                        >
                                            <Trash2 size={isMobile ? 13 : 12} />
                                        </button>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            </div>
        </GlassPanel>
    )
}

// ─────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────
export default function ImmersivePlayer({ isOpen, onClose }) {
    const { fonts } = useTheme()
    const {
        currentSong, isPlaying, progress, duration, volume,
        togglePlay, handleNext, handlePrevious, seekTo, setVolume,
        shuffleMode, repeatMode, toggleShuffle, toggleRepeat, dominantColor,
        queue, playSong, removeFromQueue, reorderQueue, clearQueue,
        likedSongIds, toggleLikeSong
    } = usePlayer()

    const [tab, setTab] = useState('lyrics')
    const [isAIOpen, setIsAIOpen] = useState(false)

    const lyricsContainerRef = useRef(null)
    const activeLyricRef = useRef(null)

    const [parsedLyrics, setParsedLyrics] = useState([])
    const [isSynced, setIsSynced] = useState(false)
    const [isLoadingLyrics, setIsLoadingLyrics] = useState(false)
    const [lyricsError, setLyricsError] = useState('')
    const [manualSearchQuery, setManualSearchQuery] = useState('')
    const [showManualSearch, setShowManualSearch] = useState(false)

    const { isMobile: resMobile, isTablet: resTablet } = useResponsive()
    const isMobile = resMobile || resTablet || (typeof window !== 'undefined' && window.innerWidth < 820)

    // Reset tab when screen size shifts
    useEffect(() => {
        if (isMobile) {
            setTab('player')
        } else {
            setTab('lyrics')
        }
    }, [isMobile])

    // Lyrics fetch
    useEffect(() => {
        if (!isOpen || !currentSong) return
        fetchLyrics()
        // eslint-disable-next-line
    }, [isOpen, currentSong])

    const cleanTrackName = (name) => {
        if (!name) return ''
        return name
            .replace(/\(From\s+[^)]+\)/gi, '')
            .replace(/\(with\s+[^)]+\)/gi, '')
            .replace(/\[From\s+[^\]]+\]/gi, '')
            .replace(/\(feat\.\s+[^)]+\)/gi, '')
            .replace(/\[feat\.\s+[^\]]+\]/gi, '')
            .replace(/\(ft\.\s+[^)]+\)/gi, '')
            .replace(/\[ft\.\s+[^\]]+\]/gi, '')
            .replace(/\(Lofi[^\)]*\)/gi, '')
            .replace(/\[Lofi[^\]]*\]/gi, '')
            .replace(/\(Remix[^\)]*\)/gi, '')
            .replace(/\[Remix[^\]]*\]/gi, '')
            .replace(/\(Acoustic[^\)]*\)/gi, '')
            .replace(/\(Live[^\)]*\)/gi, '')
            .replace(/\(Reprise[^\)]*\)/gi, '')
            .replace(/\s+-\s+From\s+.*$/gi, '')
            .replace(/\s+-\s+Single$/gi, '')
            .trim()
    }

    const getFirstArtist = (artistStr) => {
        if (!artistStr) return ''
        const parts = artistStr.split(/[,;&]|\band\b/i)
        return parts[0] ? parts[0].trim() : ''
    }

    const fetchLyrics = async (customQuery) => {
        setIsLoadingLyrics(true)
        setLyricsError('')
        setParsedLyrics([])
        setShowManualSearch(false)

        const rawSongName = currentSong.name || currentSong.title || ''
        const dur = parseFloat(currentSong.duration) || 0

        const queryStr = customQuery ? customQuery : rawSongName

        if (!queryStr && !customQuery) {
            setLyricsError('Song title is missing. Try a manual search.')
            setIsLoadingLyrics(false)
            return
        }

        if (customQuery) {
            setManualSearchQuery(customQuery)
        } else {
            setManualSearchQuery(rawSongName)
        }

        try {
            let results = []
            if (customQuery) {
                if (import.meta.env.DEV) {
                    console.log("Searching lyrics with custom query:", queryStr)
                }
                results = await client.searchLyrics({ query: queryStr })
            } else {
                const cleanedName = cleanTrackName(rawSongName)
                const fullArtists = currentSong.primaryArtists || ''
                if (import.meta.env.DEV) {
                    console.log("Searching lyrics with cleaned name:", cleanedName, "by", fullArtists)
                }

                const searchParams = {
                    track_name: cleanedName,
                    artist_name: fullArtists
                }
                if (dur > 0) {
                    searchParams.duration = Math.round(dur * 1000)
                }

                results = await client.searchLyrics(searchParams)

                // Fallback 1: Search with first artist name only
                if ((!results || results.length === 0) && fullArtists) {
                    const firstArtist = getFirstArtist(fullArtists)
                    if (firstArtist && firstArtist !== fullArtists) {
                        const fallbackParams = {
                            track_name: cleanedName,
                            artist_name: firstArtist
                        }
                        if (dur > 0) {
                            fallbackParams.duration = Math.round(dur * 1000)
                        }
                        if (import.meta.env.DEV) {
                            console.log("Fallback 1: Searching with first artist name:", cleanedName, "by", firstArtist)
                        }
                        results = await client.searchLyrics(fallbackParams)
                    }
                }

                // Fallback 2: Search with cleaned track name alone (as a generic search query)
                if (!results || results.length === 0) {
                    if (import.meta.env.DEV) {
                        console.log("Fallback 2: Searching by cleaned query alone:", cleanedName)
                    }
                    results = await client.searchLyrics({ query: cleanedName })
                }
            }

            if (results && results.length > 0) {
                // Find the first result that has synced or plain lyrics and is NOT instrumental
                let bestMatch = results.find(r => !r.instrumental && (r.syncedLyrics || r.plainLyrics))
                if (!bestMatch) {
                    // Fall back to first match with lyrics
                    bestMatch = results.find(r => r.syncedLyrics || r.plainLyrics)
                }
                if (!bestMatch) {
                    // Fall back to first result
                    bestMatch = results[0]
                }

                parseLyrics(bestMatch)
                return
            }

            setLyricsError('No lyrics found for this song.')
        } catch (e) {
            if (import.meta.env.DEV) {
                console.error('Lyrics search failed:', e)
            }
            setLyricsError('No lyrics found. Try a manual search.')
        } finally {
            setIsLoadingLyrics(false)
        }
    }

    const parseLyrics = (data) => {
        if (!data) return

        if (data.instrumental) {
            setLyricsError('Instrumental track - no lyrics required.')
            return
        }

        if (data.syncedLyrics) {
            const parsedResult = parseLocalLyrics(data.syncedLyrics)
            if (parsedResult && parsedResult.synced) {
                const parsed = parsedResult.synced.map(line => ({
                    time: line.startTime,
                    text: line.text || '·  ·  ·'
                }))
                setParsedLyrics(parsed)
                setIsSynced(true)
            } else {
                setLyricsError('No synced lyrics found.')
            }
        } else if (data.plainLyrics) {
            const parsedResult = parseLocalLyrics(data.plainLyrics)
            if (parsedResult && parsedResult.unsynced) {
                const parsed = parsedResult.unsynced.map((line, i) => ({
                    time: i * 4,
                    text: line.text || '·  ·  ·'
                }))
                setParsedLyrics(parsed)
                setIsSynced(false)
            } else {
                setLyricsError('No plain lyrics found.')
            }
        } else {
            setLyricsError('No lyrics found for this song.')
        }
    }

    const handleManualSearch = (e) => {
        e.preventDefault()
        if (!manualSearchQuery.trim()) return
        fetchLyrics(manualSearchQuery.trim())
    }

    // Active lyric
    const activeLyricIndex = (() => {
        if (!isSynced || !parsedLyrics.length) return -1
        let idx = -1
        for (let i = 0; i < parsedLyrics.length; i++) {
            if (progress >= parsedLyrics[i].time) idx = i; else break
        }
        return idx
    })()

    useEffect(() => {
        if (activeLyricRef.current && lyricsContainerRef.current) {
            const c = lyricsContainerRef.current
            const l = activeLyricRef.current
            c.scrollTo({ top: l.offsetTop - c.clientHeight / 2 + l.clientHeight / 2, behavior: 'smooth' })
        }
    }, [activeLyricIndex])

    // Accent color
    const accentColor = dominantColor
        ? (adjustColorForTheme(dominantColor, true)?.rgb || '#E07356')
        : '#E07356'

    const accentRgba = (a) => dominantColor
        ? (adjustColorForTheme(dominantColor, true)?.rgba(a) || `rgba(224,115,86,${a})`)
        : `rgba(224,115,86,${a})`

    // Artwork
    const getArtworkUrl = () => {
        if (!currentSong) return ''
        let url = ''
        if (Array.isArray(currentSong.image) && currentSong.image.length) {
            const last = currentSong.image[currentSong.image.length - 1]
            url = typeof last === 'string' ? last : (last.link || last.url || '')
        } else {
            url = currentSong.imageUrl || currentSong.image || ''
        }
        if (url && !url.includes('500x500')) url = url.replace('150x150', '500x500').replace('50x50', '500x500')
        return url
    }
    const imageUrl = getArtworkUrl()

    const songTitle = currentSong?.name || currentSong?.title || 'Unknown Song'
    const songArtist = currentSong?.primaryArtists || 'Unknown Artist'

    if (!isOpen || !currentSong) return null

    return (
        <AnimatePresence>
            <motion.div
                key="immersive-player"
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 26, stiffness: 225 }}
                drag="y"
                dragDirectionLock
                dragConstraints={{ top: 0 }}
                dragElastic={{ top: 0.05, bottom: 0.85 }}
                onDragEnd={(event, info) => {
                    // Close if swiped down significantly or with high velocity
                    if (info.offset.y > 140 || info.velocity.y > 600) {
                        onClose()
                    }
                }}
                style={{
                    position: 'fixed', inset: 0, zIndex: 9999,
                    overflow: 'hidden',
                    fontFamily: fonts?.primary || "'Inter', sans-serif",
                    color: '#fff',
                    ['--immersive-accent']: accentColor,
                    ['--immersive-accent-glow']: accentRgba(0.35),
                }}
            >
                <style>{IMMERSIVE_PLAYER_STYLES}</style>
                {/* Visual drag handle pill at the top of the sheet for mobile viewports */}
                {isMobile && (
                    <div style={{
                        width: '36px',
                        height: '4px',
                        borderRadius: '2px',
                        background: 'rgba(255, 255, 255, 0.35)',
                        position: 'absolute',
                        top: '8px',
                        left: 'calc(50% - 18px)',
                        zIndex: 10000,
                        pointerEvents: 'none',
                    }} />
                )}
                {/* ═══════════════════════════════════════════
                    BACKDROP LAYER
                ═══════════════════════════════════════════ */}
                <div style={{ position: 'absolute', inset: 0, zIndex: 0 }}>
                    {/* Album art base fill */}
                    {imageUrl && (
                        <img src={imageUrl} alt="" style={{
                            position: 'absolute', inset: '-15%',
                            width: '130%', height: '130%',
                            objectFit: 'cover',
                            filter: 'blur(80px) saturate(1.35) brightness(0.42)',
                            transform: 'scale(1.05)',
                        }} />
                    )}
                    {/* Primary dark vignette */}
                    <div style={{
                        position: 'absolute', inset: 0,
                        background: imageUrl
                            ? 'linear-gradient(180deg, rgba(10,10,12,0.55) 0%, rgba(8,8,10,0.88) 55%, rgba(6,6,8,0.96) 100%)'
                            : 'linear-gradient(180deg, #0c0c0e 0%, #060608 100%)'
                    }} />
                    <div style={{
                        position: 'absolute', inset: 0,
                        backgroundImage: `radial-gradient(circle at 20% 30%, ${accentRgba(0.08)} 0%, transparent 45%),
                          radial-gradient(circle at 80% 70%, ${accentRgba(0.06)} 0%, transparent 40%)`,
                        pointerEvents: 'none',
                    }} />
                    {/* Accent color bloom — top left */}
                    <div style={{
                        position: 'absolute', top: '-12%', left: '-8%',
                        width: '65vw', height: '65vh', borderRadius: '50%',
                        background: accentRgba(0.12),
                        filter: 'blur(100px)',
                        animation: 'morphA 24s infinite alternate ease-in-out',
                        pointerEvents: 'none'
                    }} />
                    {/* Secondary bloom — bottom right */}
                    <div style={{
                        position: 'absolute', bottom: '-14%', right: '-8%',
                        width: '55vw', height: '55vh', borderRadius: '50%',
                        background: accentRgba(0.08),
                        filter: 'blur(120px)',
                        animation: 'morphB 30s infinite alternate ease-in-out',
                        pointerEvents: 'none'
                    }} />
                    {/* Noise texture overlay for depth */}
                    <div style={{
                        position: 'absolute', inset: 0,
                        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E")`,
                        opacity: 0.028,
                        pointerEvents: 'none'
                    }} />
                </div>

                {/* ═══════════════════════════════════════════
                    HEADER BAR
                ═══════════════════════════════════════════ */}
                <div style={{
                    position: 'relative', zIndex: 10,
                    display: 'flex', alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: isMobile ? '14px 16px' : '18px 32px',
                    borderBottom: '1px solid rgba(255,255,255,0.05)',
                    background: 'rgba(0,0,0,0.2)',
                    backdropFilter: 'blur(20px)',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: isMobile ? '38px' : '88px' }}>
                        <PremiumIconBtn onClick={onClose} title="Minimize">
                            <ChevronDown size={18} strokeWidth={2} />
                        </PremiumIconBtn>
                        {!isMobile && (
                            <PremiumIconBtn onClick={() => setIsAIOpen(true)} title="AI playlist" accent={accentColor}>
                                <Sparkles size={16} />
                            </PremiumIconBtn>
                        )}
                    </div>

                    <div style={{
                        display: 'flex', alignItems: 'center', gap: '3px',
                        padding: '5px',
                        borderRadius: '16px',
                        background: 'linear-gradient(155deg, rgba(255,255,255,0.1), rgba(255,255,255,0.03))',
                        backdropFilter: 'blur(24px) saturate(1.6)',
                        WebkitBackdropFilter: 'blur(24px) saturate(1.6)',
                        border: '1px solid rgba(255,255,255,0.12)',
                        boxShadow: '0 12px 32px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.1)',
                    }}>
                        {[
                            ...(isMobile ? [{ id: 'player', icon: <Music2 size={13} />, label: 'Player' }] : []),
                            { id: 'lyrics', icon: <Mic2 size={13} />, label: 'Lyrics' },
                            { id: 'dsp', icon: <Sliders size={13} />, label: 'DSP' },
                            { id: 'queue', icon: <ListMusic size={13} />, label: isMobile ? 'Queue' : 'Up Next' }
                        ].map(({ id, icon, label }) => (
                            <button
                                key={id}
                                type="button"
                                className="immersive-tab-btn"
                                onClick={() => setTab(id)}
                                style={{
                                display: 'flex', alignItems: 'center', gap: '6px',
                                padding: isMobile ? '8px 12px' : '9px 18px',
                                borderRadius: '11px',
                                border: 'none',
                                background: tab === id
                                    ? 'linear-gradient(155deg, rgba(255,255,255,0.22), rgba(255,255,255,0.08))'
                                    : 'transparent',
                                boxShadow: tab === id
                                    ? 'inset 0 1px 1px rgba(255,255,255,0.2), 0 2px 8px rgba(0,0,0,0.25)'
                                    : 'none',
                                color: tab === id ? '#fff' : 'rgba(255,255,255,0.42)',
                                fontFamily: fonts?.primary || 'inherit',
                                fontSize: isMobile ? '12px' : '13px', fontWeight: tab === id ? '600' : '500',
                                letterSpacing: '-0.01em',
                                cursor: 'pointer',
                            }}>
                                {icon} {label}
                            </button>
                        ))}
                    </div>

                    {isMobile ? (
                        <PremiumIconBtn onClick={() => setIsAIOpen(true)} title="AI" size={38} accent={accentColor}>
                            <Sparkles size={15} />
                        </PremiumIconBtn>
                    ) : (
                        <div style={{ minWidth: '88px' }} />
                    )}
                </div>

                {/* ═══════════════════════════════════════════
                    MAIN BODY
                ═══════════════════════════════════════════ */}
                <div style={{
                    position: 'relative', zIndex: 5,
                    display: 'grid',
                    gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : 'minmax(300px, 40%) minmax(0, 60%)',
                    gap: isMobile ? '12px' : '20px',
                    height: isMobile ? 'calc(100dvh - 76px)' : 'calc(100dvh - 80px)',
                    minHeight: 0,
                    padding: isMobile ? '6px 14px 18px' : '8px 24px 20px',
                    maxWidth: '1240px',
                    margin: '0 auto',
                    width: '100%',
                    boxSizing: 'border-box',
                    alignItems: 'stretch',
                    overflow: 'hidden',
                }}>

                    {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
                        LEFT COLUMN: ARTWORK + CONTROLS
                    ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                    {(!isMobile || tab === 'player') && (
                        <div style={{
                            display: 'flex', flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            height: '100%',
                            minHeight: 0,
                            gap: 'clamp(4px, 1.2vh, 12px)',
                            paddingRight: isMobile ? 0 : '4px',
                            width: '100%',
                            minWidth: 0,
                            boxSizing: 'border-box',
                            overflow: 'hidden',
                        }}>

                            <div style={{
                                position: 'relative',
                                width: 'min(100%, min(28dvh, 252px))',
                                aspectRatio: '1',
                                flexShrink: 1,
                                minHeight: 0,
                                maxHeight: 'min(32dvh, 268px)',
                            }}>
                                {imageUrl && (
                                    <div style={{
                                        position: 'absolute',
                                        inset: '-10%',
                                        borderRadius: '28px',
                                        background: accentRgba(0.18),
                                        filter: 'blur(36px)',
                                        zIndex: 0,
                                    }} />
                                )}

                                <div style={{
                                    position: 'absolute', top: '8%', left: '10%',
                                    width: '78%', height: '78%', zIndex: 1,
                                    transform: isPlaying
                                        ? (isMobile ? 'translateX(22%)' : 'translateX(38%)')
                                        : 'translateX(0)',
                                    transition: 'transform 1s cubic-bezier(0.22, 1, 0.36, 1)',
                                    pointerEvents: 'none',
                                }}>
                                    <div
                                        className={isPlaying ? 'vinyl-spin' : ''}
                                        style={{
                                            width: '100%', height: '100%', borderRadius: '50%',
                                            background: 'radial-gradient(circle at 50% 50%, #1a1a1a 30%, #111 38%, #0d0d0d 46%, #181818 58%, #0b0b0b 72%, #1c1c1c 100%)',
                                            boxShadow: '0 8px 32px rgba(0,0,0,0.55), inset 0 0 20px rgba(0,0,0,0.75)',
                                        }}
                                    />
                                </div>

                                <div style={{
                                    position: 'relative', zIndex: 2,
                                    width: '100%', height: '100%',
                                    borderRadius: '16px', overflow: 'hidden',
                                    boxShadow: `
                                        0 24px 56px rgba(0,0,0,0.55),
                                        0 0 0 1px rgba(255,255,255,0.12),
                                        0 0 0 3px rgba(0,0,0,0.45),
                                        inset 0 0 0 1px rgba(255,255,255,0.08)
                                    `,
                                }}>
                                    {imageUrl
                                        ? <img src={imageUrl} alt={songTitle} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                                        : (
                                            <div style={{ width: '100%', height: '100%', background: 'rgba(255,255,255,0.04)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <Music2 size={48} color="rgba(255,255,255,0.2)" />
                                            </div>
                                        )}
                                    <div style={{
                                        position: 'absolute', inset: 0,
                                        background: 'linear-gradient(155deg, rgba(255,255,255,0.08) 0%, transparent 48%, rgba(0,0,0,0.1) 100%)',
                                        pointerEvents: 'none',
                                    }} />
                                </div>
                            </div>

                            {/* ── Song Info ── */}
                            <div style={{ textAlign: 'center', width: '100%', maxWidth: '100%', padding: '0 8px', flexShrink: 0 }}>
                                <div style={{
                                    fontFamily: fonts?.primary || 'inherit',
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    letterSpacing: '0.04em',
                                    textTransform: 'uppercase',
                                    color: 'rgba(255,255,255,0.38)',
                                    marginBottom: '10px',
                                }}>
                                    Now playing
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '6px' }}>
                                    <h2 style={{
                                        fontFamily: fonts?.display || fonts?.primary || 'inherit',
                                        fontSize: 'clamp(1.2rem, 2.8vh, 1.65rem)',
                                        fontWeight: '700',
                                        margin: 0, letterSpacing: '-0.025em', color: '#fff',
                                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                        maxWidth: 'calc(100% - 44px)',
                                        display: 'flex',
                                        alignItems: 'center'
                                    }}>
                                        {songTitle.length > 20 ? (
                                            <Tooltip text={songTitle}>
                                                <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {songTitle}
                                                </span>
                                            </Tooltip>
                                        ) : (
                                            songTitle
                                        )}
                                    </h2>
                                    <button
                                        onClick={() => currentSong && toggleLikeSong(currentSong)}
                                        style={{
                                            background: 'none', border: 'none', cursor: 'pointer',
                                            padding: '4px', flexShrink: 0, display: 'flex', transition: 'transform 0.2s'
                                        }}
                                        title={currentSong && likedSongIds.has(String(currentSong.id)) ? 'Unlike' : 'Like'}
                                    >
                                        <Heart
                                            size={17}
                                            fill={currentSong && likedSongIds.has(String(currentSong.id)) ? accentColor : 'none'}
                                            color={currentSong && likedSongIds.has(String(currentSong.id)) ? accentColor : 'rgba(255,255,255,0.38)'}
                                            strokeWidth={2}
                                        />
                                    </button>
                                </div>
                                <p style={{
                                    fontFamily: fonts?.primary || 'inherit',
                                    fontSize: 'clamp(0.88rem, 1.8vh, 1rem)',
                                    margin: 0, fontWeight: '500',
                                    color: 'rgba(255,255,255,0.55)',
                                    letterSpacing: '0.01em',
                                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                    width: '100%'
                                }}>
                                    {songArtist.length > 28 ? (
                                        <Tooltip text={songArtist}>
                                            <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {songArtist}
                                            </span>
                                        </Tooltip>
                                    ) : (
                                        songArtist
                                    )}
                                </p>
                                {(() => {
                                    const albumName = typeof currentSong.album === 'object'
                                        ? (currentSong.album?.name || '')
                                        : (currentSong.album || '')
                                    return albumName && (
                                        <p style={{
                                            fontSize: 'clamp(0.72rem, 1.5vh, 0.82rem)',
                                            margin: '6px 0 0',
                                            fontWeight: '500',
                                            color: 'rgba(255,255,255,0.32)',
                                            fontStyle: 'normal',
                                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                                        }}>
                                            Album: {albumName}
                                        </p>
                                    )
                                })()}
                            </div>

                            {/* ── Visualizer ── */}
                            {!isMobile && (
                                <div style={{
                                    width: '100%', maxWidth: '100%', height: '22px',
                                    opacity: isPlaying ? 0.55 : 0,
                                    transition: 'opacity 0.5s ease',
                                    flexShrink: 0,
                                }}>
                                    <AudioVisualizer />
                                </div>
                            )}

                            <GlassPanel accentColor={accentColor} screws style={{
                                borderRadius: '18px',
                                padding: '16px 18px 14px',
                                width: '100%',
                                maxWidth: '100%',
                                flexShrink: 0,
                                display: 'flex', flexDirection: 'column', gap: '14px',
                                boxSizing: 'border-box',
                            }}>
                                {/* Progress */}
                                <SkeuoProgress
                                    progress={progress}
                                    duration={duration}
                                    seekTo={seekTo}
                                    accentColor={accentColor}
                                />

                                <div style={{
                                    width: '100%',
                                    padding: '6px 10px',
                                    borderRadius: '14px',
                                    background: 'rgba(0,0,0,0.22)',
                                    boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.65), 0 1px 1px rgba(255,255,255,0.06)',
                                    border: '1px solid rgba(0,0,0,0.35)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    boxSizing: 'border-box',
                                }}>
                                    <SkeuoBtn
                                        onClick={toggleShuffle}
                                        title={shuffleMode ? 'Shuffle: On' : 'Shuffle: Off'}
                                        active={shuffleMode}
                                        activeColor={accentColor}
                                        size={40}
                                    >
                                        <Shuffle size={15} />
                                    </SkeuoBtn>

                                    <SkeuoBtn
                                        onClick={() => currentSong && handlePrevious()}
                                        title="Previous"
                                        size={42}
                                    >
                                        <SkipBack size={17} fill="currentColor" />
                                    </SkeuoBtn>

                                    <div style={{
                                        width: '58px',
                                        height: '58px',
                                        borderRadius: '50%',
                                        background: 'rgba(0,0,0,0.35)',
                                        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.6), 0 1px 1px rgba(255,255,255,0.05)',
                                        border: '1px solid rgba(0,0,0,0.45)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}>
                                        <SkeuoBtn
                                            onClick={() => currentSong && togglePlay()}
                                            title={isPlaying ? 'Pause' : 'Play'}
                                            active={isPlaying}
                                            activeColor={accentColor}
                                            size={48}
                                        >
                                            {isPlaying ? (
                                                <Pause size={18} fill="currentColor" />
                                            ) : (
                                                <Play size={18} fill="currentColor" style={{ marginLeft: '2px' }} />
                                            )}
                                        </SkeuoBtn>
                                    </div>

                                    <SkeuoBtn onClick={() => currentSong && handleNext()} title="Next" size={42}>
                                        <SkipForward size={17} fill="currentColor" />
                                    </SkeuoBtn>

                                    <SkeuoBtn
                                        onClick={toggleRepeat}
                                        title={`Repeat: ${repeatMode}`}
                                        active={repeatMode !== 'none'}
                                        activeColor={accentColor}
                                        size={40}
                                    >
                                        {repeatMode === 'one' ? <Repeat1 size={15} /> : <Repeat size={15} />}
                                    </SkeuoBtn>
                                </div>

                                {/* Volume */}
                                <SkeuoVolume volume={volume} setVolume={setVolume} accentColor={accentColor} />
                            </GlassPanel>
                        </div>
                    )}

                    {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
                        RIGHT COLUMN: LYRICS / QUEUE / DSP
                    ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                    {(!isMobile || tab === 'lyrics' || tab === 'queue' || tab === 'dsp') && (
                        <div style={{
                            height: '100%',
                            minHeight: 0,
                            display: 'flex', flexDirection: 'column',
                            paddingLeft: isMobile ? 0 : '4px',
                            width: '100%',
                            minWidth: 0,
                            boxSizing: 'border-box',
                            overflow: 'hidden',
                        }}>
                            {tab === 'lyrics' ? (
                                <LyricsPanel
                                    parsedLyrics={parsedLyrics}
                                    activeLyricIndex={activeLyricIndex}
                                    isSynced={isSynced}
                                    isLoadingLyrics={isLoadingLyrics}
                                    lyricsError={lyricsError}
                                    accentColor={accentColor}
                                    accentRgba={accentRgba}
                                    fonts={fonts}
                                    lyricsContainerRef={lyricsContainerRef}
                                    activeLyricRef={activeLyricRef}
                                    showManualSearch={showManualSearch}
                                    setShowManualSearch={setShowManualSearch}
                                    manualSearchQuery={manualSearchQuery}
                                    setManualSearchQuery={setManualSearchQuery}
                                    handleManualSearch={handleManualSearch}
                                    seekTo={seekTo}
                                    isMobile={isMobile}
                                />
                            ) : tab === 'dsp' ? (
                                <GlassPanel accentColor={accentColor} screws style={{
                                    borderRadius: '18px',
                                    height: '100%',
                                    overflow: 'hidden',
                                    padding: '12px 14px 14px',
                                    boxSizing: 'border-box',
                                }}>
                                    <DSPPanel immersive />
                                </GlassPanel>
                            ) : (
                                <ImmersiveQueuePanel
                                    queue={queue}
                                    currentSong={currentSong}
                                    playSong={playSong}
                                    removeFromQueue={removeFromQueue}
                                    reorderQueue={reorderQueue}
                                    clearQueue={clearQueue}
                                    accentColor={accentColor}
                                    accentRgba={accentRgba}
                                    fonts={fonts}
                                    isMobile={isMobile}
                                />
                            )}
                        </div>
                    )}
                </div>

                {/* AI Vibe Playlist Assistant */}
                <AIAssistantModal isOpen={isAIOpen} onClose={() => setIsAIOpen(false)} />
            </motion.div>
        </AnimatePresence>
    )
}
