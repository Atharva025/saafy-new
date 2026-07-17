import { useState, useEffect } from 'react'
import { usePlayer } from '@/context/PlayerContext'
import { useTheme } from '@/context/ThemeContext'
import { adjustColorForTheme } from '@/lib/utils'
import { useResponsive } from '@/hooks/useResponsive'
import Tooltip from './Tooltip'
import {
    Shuffle,
    Repeat,
    Repeat1,
    SkipBack,
    SkipForward,
    Play,
    Pause,
    Volume2,
    Volume1,
    VolumeX,
    Music,
    ListMusic,
    Maximize2,
    Heart
} from 'lucide-react'

export default function BasicPlayer({ showQueue, setShowQueue, isHidden }) {
    const { colors, fonts, isDark } = useTheme()
    const { isMobile } = useResponsive()
    const {
        currentSong,
        isPlaying,
        progress,
        duration,
        volume,
        togglePlay,
        handleNext,
        handlePrevious,
        seekTo,
        setVolume,
        shuffleMode,
        repeatMode,
        toggleShuffle,
        toggleRepeat,
        dominantColor,
        setIsImmersiveOpen,
        error,
        clearError,
        likedSongIds,
        toggleLikeSong
    } = usePlayer()

    const [isHovered, setIsHovered] = useState(false)
    const [volumeHovered, setVolumeHovered] = useState(false)
    const [volumeExpanded, setVolumeExpanded] = useState(false)
    const [progressHovered, setProgressHovered] = useState(false)
    const [hoverTime, setHoverTime] = useState(0)
    const [hoverXPercent, setHoverXPercent] = useState(0)
    const [artHovered, setArtHovered] = useState(false)

    const accentColor = dominantColor
        ? (adjustColorForTheme(dominantColor, isDark)?.rgb || colors.accent)
        : colors.accent;

    const formatTime = (seconds) => {
        if (!seconds || isNaN(seconds)) return '0:00'
        const mins = Math.floor(seconds / 60)
        const secs = Math.floor(seconds % 60)
        return `${mins}:${secs.toString().padStart(2, '0')}`
    }

    const handleProgressClick = (e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const percent = (e.clientX - rect.left) / rect.width
        seekTo(percent * duration)
    }

    const handleProgressMouseMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const percent = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
        setHoverXPercent(percent * 100)
        setHoverTime(percent * duration)
    }

    const handleVolumeClick = (e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        if (isMobile) {
            // Vertical slider for mobile - calculate from bottom
            const percent = 1 - ((e.clientY - rect.top) / rect.height)
            setVolume(Math.max(0, Math.min(1, percent)))
        } else {
            // Horizontal slider for desktop
            const percent = (e.clientX - rect.left) / rect.width
            setVolume(Math.max(0, Math.min(1, percent)))
        }
    }

    const handleVolumeKeyDown = (e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            setVolume(Math.min(1, volume + 0.05))
            e.preventDefault()
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            setVolume(Math.max(0, volume - 0.05))
            e.preventDefault()
        }
    }

    const handleProgressKeyDown = (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            seekTo(Math.min(duration, progress + 5))
            e.preventDefault()
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            seekTo(Math.max(0, progress - 5))
            e.preventDefault()
        }
    }

    const progressPercent = duration ? (progress / duration) * 100 : 0
    // Use highest quality image available - check both .link and .url
    const imageUrl = currentSong?.image?.[2]?.link || currentSong?.image?.[2]?.url ||
        currentSong?.image?.[1]?.link || currentSong?.image?.[1]?.url ||
        currentSong?.image?.[0]?.link || currentSong?.image?.[0]?.url ||
        currentSong?.imageUrl || ''

    return (
        <div
            className="player-bar-wrapper"
            style={{
                position: 'fixed',
                bottom: 'clamp(10px, 2.5vw, 20px)',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 100,
                width: 'min(96vw, 620px)',
                maxWidth: '620px',
                display: isHidden ? 'none' : 'block',
            }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {error && (
                <div style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 200,
                    background: isDark ? 'rgba(28, 24, 22, 0.96)' : 'rgba(252, 249, 244, 0.97)',
                    backdropFilter: 'blur(16px)',
                    WebkitBackdropFilter: 'blur(16px)',
                    borderRadius: 'clamp(14px, 3vw, 18px)',
                    border: `1.5px solid ${colors.accent || '#c45c3e'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0 20px',
                    boxShadow: 'var(--shadow-ske-sm)',
                    animation: 'fadeIn 0.25s ease-out',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                        <div style={{
                            width: '24px',
                            height: '24px',
                            borderRadius: '6px',
                            background: '#EF4444',
                            color: '#fff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                        }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <circle cx="12" cy="12" r="10" />
                                <line x1="12" y1="8" x2="12" y2="12" />
                                <line x1="12" y1="16" x2="12.01" y2="16" />
                            </svg>
                        </div>
                        <div style={{
                            fontFamily: fonts.primary,
                            fontSize: '0.85rem',
                            fontWeight: 600,
                            color: colors.ink,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                        }}>
                            {error}
                        </div>
                    </div>
                    <button
                        onClick={clearError}
                        style={{
                            padding: '6px 12px',
                            borderRadius: '8px',
                            background: colors.accent || '#c45c3e',
                            color: '#fff',
                            border: 'none',
                            fontFamily: fonts.primary,
                            fontWeight: 700,
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                            boxShadow: '0 2px 6px rgba(196, 92, 62, 0.2)',
                            flexShrink: 0,
                            transition: 'all 0.2s',
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.filter = 'brightness(1.08)'}
                        onMouseLeave={(e) => e.currentTarget.style.filter = 'none'}
                    >
                        Dismiss
                    </button>
                </div>
            )}
            <div
                className="ske-textured ske-float"
                style={{
                    background: isDark
                        ? 'linear-gradient(135deg, rgba(26, 22, 20, 0.88) 0%, rgba(37, 34, 32, 0.88) 100%)'
                        : 'linear-gradient(135deg, rgba(253, 251, 249, 0.90) 0%, rgba(245, 242, 235, 0.90) 100%)',
                    backdropFilter: 'blur(24px) saturate(190%)',
                    WebkitBackdropFilter: 'blur(24px) saturate(190%)',
                    borderRadius: 'clamp(14px, 3vw, 18px)',
                    border: dominantColor
                        ? `1px solid ${adjustColorForTheme(dominantColor, isDark)?.rgba(isDark ? 0.28 : 0.20) || 'var(--color-border)'}`
                        : `1px solid var(--color-border)`,
                    boxShadow: dominantColor
                        ? `${isHovered ? '0 20px 48px' : '0 12px 36px'} ${adjustColorForTheme(dominantColor, isDark)?.rgba(isDark ? 0.38 : 0.18) || 'rgba(0,0,0,0.15)'}`
                        : (isHovered ? 'var(--shadow-ske-lg)' : 'var(--shadow-ske-md)'),
                    overflow: 'hidden',
                    transition: 'box-shadow 350ms cubic-bezier(0.34, 1.56, 0.64, 1), border-color 0.3s ease, transform 350ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                    position: 'relative',
                    transform: isHovered ? 'translateY(-3px) scale(1.01)' : 'translateY(0) scale(1)',
                }}
            >
                {/* Glass gloss shine reflection at the top */}
                <div style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: '48%',
                    background: isDark
                        ? 'linear-gradient(to bottom, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.02) 60%, rgba(255, 255, 255, 0) 100%)'
                        : 'linear-gradient(to bottom, rgba(255, 255, 255, 0.45) 0%, rgba(255, 255, 255, 0.08) 50%, rgba(255, 255, 255, 0) 100%)',
                    pointerEvents: 'none',
                    zIndex: 2,
                }} />

                {isMobile ? (
                    /* COMPACT PREMIUM MOBILE PLAYER BAR */
                    <div 
                        onClick={() => setIsImmersiveOpen(true)}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '6px 12px 8px 12px',
                            height: '56px',
                            boxSizing: 'border-box',
                            position: 'relative',
                            cursor: 'pointer',
                            width: '100%',
                            gap: '12px',
                        }}
                    >
                        {/* Left Info: Art + Metadata */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                            <div className="ske-art" style={{ width: '38px', height: '38px', borderRadius: '8px', overflow: 'hidden', flexShrink: 0, background: colors.paperDark }}>
                                {currentSong && imageUrl ? (
                                    <img src={imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <Music size={16} color={colors.inkLight} />
                                    </div>
                                )}
                            </div>
                            
                            <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{
                                    fontFamily: fonts.primary,
                                    fontWeight: 600,
                                    fontSize: '0.8rem',
                                    color: colors.ink,
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                }}>
                                    {currentSong ? currentSong.name : 'No track selected'}
                                </div>
                                <div style={{
                                    fontFamily: fonts.mono,
                                    fontSize: '0.65rem',
                                    color: colors.inkMuted,
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    marginTop: '1px',
                                }}>
                                    {currentSong ? currentSong.primaryArtists : '—'}
                                </div>
                            </div>
                        </div>

                        {/* Right Controls */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                            {/* Play / Pause button */}
                            <button
                                onClick={togglePlay}
                                disabled={!currentSong}
                                className="ske-raised-xs ske-spring-btn"
                                style={{
                                    width: '36px',
                                    height: '36px',
                                    borderRadius: '50%',
                                    background: isPlaying ? accentColor : 'var(--color-paper-dark)',
                                    color: isPlaying ? '#fff' : colors.ink,
                                    border: '1px solid var(--color-border)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: currentSong ? 'pointer' : 'default',
                                }}
                            >
                                {isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" style={{ marginLeft: '1.5px' }} />}
                            </button>

                            {/* Next button */}
                            <button
                                onClick={handleNext}
                                disabled={!currentSong}
                                className="ske-spring-btn"
                                style={{
                                    width: '36px',
                                    height: '36px',
                                    borderRadius: '50%',
                                    background: 'transparent',
                                    color: colors.ink,
                                    border: 'none',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: currentSong ? 'pointer' : 'default',
                                }}
                            >
                                <SkipForward size={16} fill="currentColor" />
                            </button>
                        </div>
                    </div>
                ) : (
                    /* DESKTOP LAYOUT (original) */
                    <>
                        {/* Main Content Row */}
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 'clamp(8px, 2vw, 14px)',
                            padding: 'clamp(10px, 2.5vw, 12px) clamp(12px, 3vw, 18px)',
                            flexWrap: 'nowrap',
                        }}>
                            {/* Album Art */}
                            <div
                                onClick={() => setIsImmersiveOpen(true)}
                                onMouseEnter={() => setArtHovered(true)}
                                onMouseLeave={() => setArtHovered(false)}
                                className="ske-art"
                                style={{
                                    width: 'clamp(40px, 9vw, 48px)',
                                    height: 'clamp(40px, 9vw, 48px)',
                                    borderRadius: 'clamp(6px, 2vw, 8px)',
                                    overflow: 'hidden',
                                    flexShrink: 0,
                                    background: colors.paperDark,
                                    position: 'relative',
                                    transition: 'box-shadow 0.4s ease, transform 0.4s ease',
                                    transform: artHovered ? 'scale(1.05)' : 'scale(1)',
                                    cursor: 'pointer',
                                }}
                            >
                                {currentSong && imageUrl ? (
                                    <>
                                        <img
                                            src={imageUrl}
                                            alt=""
                                            style={{
                                                width: '100%',
                                                height: '100%',
                                                objectFit: 'cover',
                                                transform: artHovered ? 'scale(1.12)' : 'scale(1)',
                                                transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                                            }}
                                        />
                                        <div style={{
                                            position: 'absolute',
                                            inset: 0,
                                            background: 'rgba(0,0,0,0.35)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            opacity: artHovered ? 1 : 0,
                                            transition: 'opacity 0.2s ease',
                                            color: '#fff',
                                        }}>
                                            <Maximize2 size={14} />
                                        </div>
                                    </>
                                ) : (
                                    <div style={{
                                        width: '100%',
                                        height: '100%',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}>
                                        <Music size={20} color={colors.inkLight} />
                                    </div>
                                )}
                            </div>

                            {/* Song Info */}
                            <div style={{
                                minWidth: '100px',
                                maxWidth: '160px',
                                flex: 1,
                                overflow: 'hidden',
                            }}>
                                {currentSong ? (
                                    <>
                                        {currentSong.name && currentSong.name.length > 20 ? (
                                            <Tooltip text={currentSong.name}>
                                                <div
                                                    className="ske-text-raised"
                                                    style={{
                                                        fontFamily: fonts.primary,
                                                        fontWeight: 600,
                                                        fontSize: 'clamp(0.72rem, 2vw, 0.85rem)',
                                                        color: colors.ink,
                                                        whiteSpace: 'nowrap',
                                                        overflow: 'hidden',
                                                        textOverflow: 'ellipsis',
                                                        lineHeight: 1.3,
                                                    }}
                                                >
                                                    {currentSong.name}
                                                </div>
                                            </Tooltip>
                                        ) : (
                                            <div
                                                className="ske-text-raised"
                                                style={{
                                                    fontFamily: fonts.primary,
                                                    fontWeight: 600,
                                                    fontSize: 'clamp(0.72rem, 2vw, 0.85rem)',
                                                    color: colors.ink,
                                                    whiteSpace: 'nowrap',
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                    lineHeight: 1.3,
                                                }}
                                            >
                                                {currentSong.name}
                                            </div>
                                        )}
                                        <div style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            marginTop: '2px',
                                            minWidth: 0,
                                        }}>
                                            {currentSong.primaryArtists && currentSong.primaryArtists.length > 28 ? (
                                                <Tooltip text={currentSong.primaryArtists}>
                                                    <div style={{
                                                        fontFamily: fonts.mono,
                                                        fontSize: 'clamp(0.62rem, 1.8vw, 0.7rem)',
                                                        color: colors.inkMuted,
                                                        whiteSpace: 'nowrap',
                                                        overflow: 'hidden',
                                                        textOverflow: 'ellipsis',
                                                        flex: 1,
                                                    }}>
                                                        {currentSong.primaryArtists}
                                                    </div>
                                                </Tooltip>
                                            ) : (
                                                <div style={{
                                                    fontFamily: fonts.mono,
                                                    fontSize: 'clamp(0.62rem, 1.8vw, 0.7rem)',
                                                    color: colors.inkMuted,
                                                    whiteSpace: 'nowrap',
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                    flex: 1,
                                                }}>
                                                    {currentSong.primaryArtists}
                                                </div>
                                            )}
                                            {isPlaying && (
                                                <div style={{ display: 'flex', alignItems: 'flex-end', gap: '1.5px', height: '8px', flexShrink: 0, paddingBottom: '1px' }}>
                                                    <span className="sr-only">Now playing</span>
                                                    {[0.6, 1, 0.4].map((h, i) => (
                                                        <div
                                                            key={i}
                                                            style={{
                                                                width: '2px',
                                                                height: `${h * 100}%`,
                                                                background: accentColor,
                                                                borderRadius: '1px',
                                                                animation: `barBounce 0.6s ease-in-out ${i * 0.15}s infinite alternate`,
                                                                transformOrigin: 'bottom',
                                                            }}
                                                        />
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </>
                                ) : (
                                    <div style={{
                                        fontFamily: fonts.primary,
                                        fontSize: 'clamp(0.7rem, 1.8vw, 0.8rem)',
                                        color: colors.inkLight,
                                    }}>
                                        No track selected
                                    </div>
                                )}
                            </div>

                            {/* Heart/Like Button */}
                            {currentSong && (
                                <button
                                    onClick={() => toggleLikeSong(currentSong)}
                                    style={{
                                        background: 'transparent',
                                        border: 'none',
                                        cursor: 'pointer',
                                        padding: '4px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: likedSongIds.has(String(currentSong.id)) ? '#FF4F6C' : colors.inkMuted,
                                        transition: 'all 0.2s',
                                        marginLeft: '8px',
                                    }}
                                    title={likedSongIds.has(String(currentSong.id)) ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                                >
                                    <Heart
                                        size={18}
                                        fill={likedSongIds.has(String(currentSong.id)) ? '#FF4F6C' : 'none'}
                                    />
                                </button>
                            )}

                            <div style={{ flex: 1 }} />

                            {/* Controls */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                {/* Shuffle */}
                                <button
                                    onClick={toggleShuffle}
                                    className={`icon-btn ske-spring-btn ${shuffleMode ? 'active' : ''}`}
                                    style={{
                                        width: '32px',
                                        height: '32px',
                                        borderRadius: '8px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        position: 'relative',
                                        transition: 'transform 250ms var(--ease-spring), color 0.2s ease',
                                    }}
                                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.15) translateY(-1px)'}
                                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1) translateY(0)'}
                                    title={shuffleMode ? "Shuffle: On" : "Shuffle: Off"}
                                >
                                    <Shuffle size={14} />
                                    {shuffleMode && (
                                        <div style={{
                                            position: 'absolute',
                                            bottom: '2px',
                                            width: '4px',
                                            height: '4px',
                                            borderRadius: '50%',
                                            background: accentColor,
                                            boxShadow: `0 0 6px 1px ${accentColor}`,
                                            animation: 'pulseGlow 1.5s infinite alternate',
                                        }} />
                                    )}
                                </button>

                                {/* Previous */}
                                <button
                                    onClick={handlePrevious}
                                    disabled={!currentSong}
                                    className="icon-btn ske-spring-btn"
                                    style={{
                                        width: '32px',
                                        height: '32px',
                                        borderRadius: '8px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        transition: 'transform 250ms var(--ease-spring), color 0.2s ease, opacity 0.2s ease',
                                    }}
                                    onMouseEnter={(e) => { if (currentSong) e.currentTarget.style.transform = 'scale(1.15) translateY(-1px)' }}
                                    onMouseLeave={(e) => { if (currentSong) e.currentTarget.style.transform = 'scale(1) translateY(0)' }}
                                    title="Previous"
                                >
                                    <SkipBack size={14} fill="currentColor" />
                                </button>

                                {/* Play/Pause */}
                                <button
                                    onClick={togglePlay}
                                    disabled={!currentSong}
                                    className="ske-raised ske-spring-btn"
                                    style={{
                                        width: '38px',
                                        height: '38px',
                                        borderRadius: '50%',
                                        background: isPlaying ? accentColor : 'var(--color-paper-dark)',
                                        color: isPlaying ? 'var(--color-paper)' : 'var(--color-ink)',
                                        border: `1px solid ${isPlaying ? accentColor : 'var(--color-border)'}`,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: currentSong ? 'pointer' : 'default',
                                        transition: 'transform 250ms var(--ease-spring), background-color 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease, filter 0.2s ease',
                                        boxShadow: isPlaying ? `0 4px 14px ${accentColor}50, var(--shadow-ske-sm)` : 'var(--shadow-ske-sm)',
                                    }}
                                    onMouseEnter={(e) => { if (currentSong) e.currentTarget.style.transform = 'scale(1.12)' }}
                                    onMouseLeave={(e) => { if (currentSong) e.currentTarget.style.transform = 'scale(1)' }}
                                    title={isPlaying ? "Pause" : "Play"}
                                >
                                    {isPlaying ? (
                                        <Pause size={16} fill="currentColor" color="currentColor" />
                                    ) : (
                                        <Play size={16} fill="currentColor" color="currentColor" style={{ marginLeft: '2px' }} />
                                    )}
                                </button>

                                {/* Next */}
                                <button
                                    onClick={handleNext}
                                    disabled={!currentSong}
                                    className="icon-btn ske-spring-btn"
                                    style={{
                                        width: '32px',
                                        height: '32px',
                                        borderRadius: '8px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        transition: 'transform 250ms var(--ease-spring), color 0.2s ease, opacity 0.2s ease',
                                    }}
                                    onMouseEnter={(e) => { if (currentSong) e.currentTarget.style.transform = 'scale(1.15) translateY(-1px)' }}
                                    onMouseLeave={(e) => { if (currentSong) e.currentTarget.style.transform = 'scale(1) translateY(0)' }}
                                    title="Next"
                                >
                                    <SkipForward size={14} fill="currentColor" />
                                </button>

                                {/* Repeat */}
                                <button
                                    onClick={toggleRepeat}
                                    className={`icon-btn ske-spring-btn ${repeatMode !== 'none' ? 'active' : ''}`}
                                    style={{
                                        width: '32px',
                                        height: '32px',
                                        borderRadius: '8px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        position: 'relative',
                                        transition: 'transform 250ms var(--ease-spring), color 0.2s ease',
                                    }}
                                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.15) translateY(-1px)'}
                                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1) translateY(0)'}
                                    title={`Repeat: ${repeatMode}`}
                                >
                                    {repeatMode === 'one' ? (
                                        <Repeat1 size={14} />
                                    ) : (
                                        <Repeat size={14} />
                                    )}
                                    {repeatMode !== 'none' && (
                                        <div style={{
                                            position: 'absolute',
                                            bottom: '2px',
                                            width: '4px',
                                            height: '4px',
                                            borderRadius: '50%',
                                            background: accentColor,
                                            boxShadow: `0 0 6px 1px ${accentColor}`,
                                            animation: 'pulseGlow 1.5s infinite alternate',
                                        }} />
                                    )}
                                </button>
                            </div>

                            {/* Divider */}
                            <div style={{ width: '1px', height: '28px', background: colors.rule }} />

                            {/* Volume */}
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0',
                                    position: 'relative',
                                }}
                                onMouseEnter={() => setVolumeHovered(true)}
                                onMouseLeave={() => setVolumeHovered(false)}
                            >
                                <div
                                    onClick={handleVolumeClick}
                                    onFocus={() => setVolumeHovered(true)}
                                    onBlur={() => setVolumeHovered(false)}
                                    role="slider"
                                    aria-label="Volume"
                                    aria-valuenow={Math.round(volume * 100)}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    tabIndex={0}
                                    onKeyDown={handleVolumeKeyDown}
                                    style={{
                                        width: volumeHovered ? '80px' : '0px',
                                        height: '24px',
                                        cursor: 'pointer',
                                        overflow: 'hidden',
                                        transition: 'width 300ms cubic-bezier(0.34, 1.56, 0.64, 1), padding 300ms ease',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'flex-end',
                                        paddingRight: volumeHovered ? '8px' : '0',
                                        outline: 'none',
                                    }}
                                >
                                    <div style={{
                                        position: 'relative',
                                        width: '70px',
                                        height: '6px',
                                        transition: 'height 0.2s ease',
                                    }}>
                                        {/* Track background */}
                                        <div
                                            className="ske-recessed"
                                            style={{
                                                position: 'absolute',
                                                top: 0,
                                                left: 0,
                                                width: '100%',
                                                height: '100%',
                                                borderRadius: '3px',
                                            }}
                                        />
                                        {/* Track fill */}
                                        <div
                                            className="ske-progress-fill"
                                            style={{
                                                position: 'absolute',
                                                top: 0,
                                                left: 0,
                                                width: `${volume * 100}%`,
                                                height: '100%',
                                                background: `linear-gradient(90deg, ${colors.accent} 0%, ${accentColor} 100%)`,
                                                borderRadius: '3px',
                                            }}
                                        />
                                        {/* Thumb */}
                                        <div
                                            className="ske-raised-xs"
                                            style={{
                                                position: 'absolute',
                                                top: '50%',
                                                left: `${volume * 100}%`,
                                                transform: volumeHovered ? 'translate(-50%, -50%) scale(1.2)' : 'translate(-50%, -50%) scale(0)',
                                                width: '10px',
                                                height: '10px',
                                                borderRadius: '50%',
                                                background: 'var(--color-paper-dark)',
                                                border: '1px solid var(--color-border)',
                                                transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                                            }}
                                        />
                                    </div>
                                </div>

                                <button
                                    onClick={() => setVolume(volume > 0 ? 0 : 0.7)}
                                    className="icon-btn"
                                    aria-label={volume === 0 ? "Unmute" : "Mute"}
                                    style={{
                                        width: '32px',
                                        height: '32px',
                                        borderRadius: '8px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >
                                    {volume === 0 ? (
                                        <VolumeX size={18} />
                                    ) : volume < 0.5 ? (
                                        <Volume1 size={18} />
                                    ) : (
                                        <Volume2 size={18} />
                                    )}
                                </button>
                            </div>
                        </div>

                        {/* Progress Bar */}
                        {currentSong && (
                            <div style={{ padding: '0 18px 10px 18px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <span style={{
                                        fontFamily: fonts.mono,
                                        fontSize: '0.65rem',
                                        color: colors.inkMuted,
                                        width: '32px',
                                        textAlign: 'right',
                                    }}>
                                        {formatTime(progress)}
                                    </span>
                                    <div
                                        onClick={handleProgressClick}
                                        onMouseEnter={() => setProgressHovered(true)}
                                        onMouseLeave={() => setProgressHovered(false)}
                                        onMouseMove={handleProgressMouseMove}
                                        role="slider"
                                        aria-label="Playback progress"
                                        aria-valuenow={Math.round(progress)}
                                        aria-valuemin={0}
                                        aria-valuemax={Math.round(duration) || 100}
                                        tabIndex={0}
                                        onKeyDown={handleProgressKeyDown}
                                        style={{
                                            flex: 1,
                                            height: '24px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            cursor: 'pointer',
                                            position: 'relative',
                                            outline: 'none',
                                        }}
                                    >
                                        <div
                                            className="ske-recessed"
                                            style={{
                                                width: '100%',
                                                height: progressHovered ? '7px' : '5px',
                                                borderRadius: '3px',
                                                position: 'relative',
                                                transition: 'height 200ms cubic-bezier(0.16, 1, 0.3, 1)',
                                            }}
                                        >
                                            {/* Tooltip Time Badge */}
                                            {progressHovered && duration > 0 && (
                                                <div
                                                    className="ske-textured ske-float"
                                                    style={{
                                                        position: 'absolute',
                                                        bottom: '100%',
                                                        left: `${hoverXPercent}%`,
                                                        transform: 'translate(-50%, -10px)',
                                                        background: 'var(--color-overlay-deep)',
                                                        border: `1px solid var(--color-accent-border)`,
                                                        backdropFilter: 'blur(10px)',
                                                        WebkitBackdropFilter: 'blur(10px)',
                                                        padding: '4px 8px',
                                                        borderRadius: '6px',
                                                        fontFamily: fonts.mono,
                                                        fontSize: '0.65rem',
                                                        fontWeight: 600,
                                                        color: colors.ink,
                                                        whiteSpace: 'nowrap',
                                                        pointerEvents: 'none',
                                                        zIndex: 1000,
                                                        animation: 'fadeIn 0.15s ease-out',
                                                    }}
                                                >
                                                    {formatTime(hoverTime)}
                                                </div>
                                            )}

                                            {/* Progress Fill */}
                                            <div
                                                className="ske-progress-fill"
                                                style={{
                                                    height: '100%',
                                                    width: `${progressPercent}%`,
                                                    background: `linear-gradient(90deg, ${colors.accent} 0%, ${accentColor} 100%)`,
                                                    borderRadius: '3px',
                                                    transition: 'width 0.1s linear',
                                                }}
                                            />

                                            {/* Progress Thumb Handle */}
                                            <div
                                                className="ske-raised-xs"
                                                style={{
                                                    position: 'absolute',
                                                    top: '50%',
                                                    left: `${progressPercent}%`,
                                                    transform: progressHovered ? 'translate(-50%, -50%) scale(1.35)' : 'translate(-50%, -50%) scale(1)',
                                                    width: '12px',
                                                    height: '12px',
                                                    borderRadius: '50%',
                                                    background: 'var(--color-paper-dark)',
                                                    border: `1.5px solid ${accentColor}`,
                                                    boxShadow: progressHovered ? `0 2px 8px ${accentColor}50, var(--shadow-ske-xs)` : 'var(--shadow-ske-xs)',
                                                    transition: 'transform 250ms var(--ease-spring), box-shadow 0.2s ease, border-color 0.2s ease',
                                                }}
                                            />
                                        </div>
                                    </div>
                                    <span style={{
                                        fontFamily: fonts.mono,
                                        fontSize: '0.65rem',
                                        color: colors.inkLight,
                                        width: '32px',
                                    }}>
                                        {formatTime(duration)}
                                    </span>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            <style>{`
                @keyframes barBounce {
                    from { transform: scaleY(0.35); opacity: 0.7; }
                    to   { transform: scaleY(1);    opacity: 1; }
                }
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to   { opacity: 1; }
                }
                @keyframes pulseGlow {
                    from { transform: scale(0.9); opacity: 0.8; }
                    to   { transform: scale(1.3); opacity: 1; }
                }
            `}</style>
        </div>
    )
}
