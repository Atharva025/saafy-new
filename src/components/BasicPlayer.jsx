import { useState, useEffect } from 'react'
import { usePlayer } from '@/context/PlayerContext'
import { useTheme } from '@/context/ThemeContext'
import { adjustColorForTheme } from '@/lib/utils'
import { useResponsive } from '@/hooks/useResponsive'
import Tooltip from './Tooltip'
import AnimatedLikeButton from './AnimatedLikeButton'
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
    Maximize2
} from 'lucide-react'

export default function BasicPlayer({ isHidden }) {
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
        toggleLikeSong,
        isQueueOpen,
        toggleQueue
    } = usePlayer()

    const [isHovered, setIsHovered] = useState(false)
    const [volumeHovered, setVolumeHovered] = useState(false)
    const [progressHovered, setProgressHovered] = useState(false)
    const [hoverTime, setHoverTime] = useState(0)
    const [hoverXPercent, setHoverXPercent] = useState(0)
    const [artHovered, setArtHovered] = useState(false)

    const accentColor = dominantColor
        ? (adjustColorForTheme(dominantColor, isDark)?.rgb || colors.accent)
        : colors.accent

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
            const percent = 1 - ((e.clientY - rect.top) / rect.height)
            setVolume(Math.max(0, Math.min(1, percent)))
        } else {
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
    const imageUrl = currentSong?.image?.[2]?.link || currentSong?.image?.[2]?.url ||
        currentSong?.image?.[1]?.link || currentSong?.image?.[1]?.url ||
        currentSong?.image?.[0]?.link || currentSong?.image?.[0]?.url ||
        currentSong?.imageUrl || ''

    return (
        <div
            className="player-bar-wrapper fixed bottom-[calc(10px+env(safe-area-inset-bottom,0px))] md:bottom-5 left-1/2 -translate-x-1/2 z-[100] w-[calc(100vw-16px)] md:w-[min(94vw,680px)] max-w-[680px]"
            style={{
                display: isHidden ? 'none' : 'block',
            }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Error Overlay Toast */}
            {error && (
                <div style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 200,
                    background: isDark ? 'rgba(28, 24, 22, 0.96)' : 'rgba(255, 255, 255, 0.97)',
                    backdropFilter: 'blur(16px)',
                    WebkitBackdropFilter: 'blur(16px)',
                    borderRadius: 'clamp(14px, 3vw, 18px)',
                    border: `1.5px solid ${accentColor}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0 20px',
                    boxShadow: `0 10px 30px ${accentColor}33`,
                    animation: 'fadeIn 0.25s ease-out',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                        <div style={{
                            width: '24px',
                            height: '24px',
                            borderRadius: '50%',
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
                            padding: '6px 14px',
                            borderRadius: '12px',
                            background: accentColor,
                            color: '#fff',
                            border: 'none',
                            fontFamily: fonts.primary,
                            fontWeight: 700,
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                        }}
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {/* ── Main Glassmorphic Player Card Container ── */}
            <div
                className="ske-textured ske-float"
                style={{
                    background: isDark
                        ? 'radial-gradient(120% 120% at 50% 0%, rgba(32, 26, 22, 0.78) 0%, rgba(18, 14, 12, 0.84) 100%)'
                        : 'radial-gradient(120% 120% at 50% 0%, rgba(255, 255, 255, 0.82) 0%, rgba(248, 244, 238, 0.74) 100%)',
                    backdropFilter: 'blur(32px) saturate(210%) brightness(1.08)',
                    WebkitBackdropFilter: 'blur(32px) saturate(210%) brightness(1.08)',
                    borderRadius: 'clamp(16px, 3vw, 22px)',
                    border: isDark
                        ? '1px solid rgba(255, 255, 255, 0.14)'
                        : '1px solid rgba(255, 255, 255, 0.85)',
                    boxShadow: isDark
                        ? `0 24px 64px rgba(0, 0, 0, 0.58), 0 0 50px ${accentColor}28, inset 0 1px 0 rgba(255, 255, 255, 0.2)`
                        : `0 18px 50px rgba(26, 22, 20, 0.12), 0 0 45px ${accentColor}22, inset 0 1.5px 0 #ffffff, inset 0 -1px 0 rgba(0, 0, 0, 0.04)`,
                    overflow: 'hidden',
                    position: 'relative',
                    transition: 'box-shadow 350ms cubic-bezier(0.34, 1.56, 0.64, 1), border-color 0.3s ease, transform 350ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                    transform: isHovered ? 'translateY(-3px) scale(1.01)' : 'translateY(0) scale(1)',
                }}
            >
                {/* Dynamic Album Art Blurred Backplate Reflection */}
                {imageUrl && (
                    <>
                        <img
                            src={imageUrl}
                            alt=""
                            style={{
                                position: 'absolute',
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                objectPosition: 'center',
                                filter: 'blur(50px) saturate(170%)',
                                transform: 'scale(1.5)',
                                opacity: isDark ? 0.32 : 0.22,
                                pointerEvents: 'none',
                                zIndex: 0,
                                transition: 'opacity 0.5s ease',
                            }}
                        />
                        <div style={{
                            position: 'absolute',
                            inset: 0,
                            zIndex: 0,
                            pointerEvents: 'none',
                            background: isDark
                                ? 'linear-gradient(135deg, rgba(14, 12, 10, 0.55) 0%, rgba(24, 20, 16, 0.48) 100%)'
                                : 'linear-gradient(135deg, rgba(255,255,255,0.52) 0%, rgba(248,245,240,0.45) 100%)',
                        }} />
                    </>
                )}

                {/* Glass Gloss Shine Reflection at the top */}
                <div style={{
                    position: 'absolute',
                    top: 0, left: 0, right: 0,
                    height: '48%',
                    background: isDark
                        ? 'linear-gradient(to bottom, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0.02) 60%, rgba(255, 255, 255, 0) 100%)'
                        : 'linear-gradient(to bottom, rgba(255, 255, 255, 0.65) 0%, rgba(255, 255, 255, 0.15) 50%, rgba(255, 255, 255, 0) 100%)',
                    pointerEvents: 'none',
                    zIndex: 2,
                }} />

                {isMobile ? (
                    /* COMPACT MOBILE PLAYER BAR */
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
                            zIndex: 4,
                        }}
                    >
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

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                            {currentSong && (
                                <AnimatedLikeButton
                                    song={currentSong}
                                    likedSongIds={likedSongIds}
                                    toggleLikeSong={toggleLikeSong}
                                    size={18}
                                />
                            )}
                            <button
                                onClick={toggleQueue}
                                style={{
                                    width: '34px',
                                    height: '34px',
                                    borderRadius: '50%',
                                    background: isQueueOpen ? `${colors.accent}20` : 'transparent',
                                    color: isQueueOpen ? colors.accent : colors.ink,
                                    border: 'none',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                }}
                                title={isQueueOpen ? "Close Queue" : "Open Queue"}
                            >
                                <ListMusic size={16} />
                            </button>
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
                    /* DESKTOP LAYOUT (PRESERVED ORIGINAL DESIGN + ENHANCED GLASSMORPHISM) */
                    <div style={{ position: 'relative', zIndex: 4 }}>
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
                                minWidth: '80px',
                                maxWidth: 'clamp(120px, 20vw, 180px)',
                                flex: '1 1 auto',
                                overflow: 'hidden',
                            }}>
                                {currentSong ? (
                                    <>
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
                                        <div style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            marginTop: '2px',
                                            minWidth: 0,
                                        }}>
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
                                            {isPlaying && (
                                                <div style={{ display: 'flex', alignItems: 'flex-end', gap: '1.5px', height: '8px', flexShrink: 0, paddingBottom: '1px' }}>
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
                                <AnimatedLikeButton
                                    song={currentSong}
                                    likedSongIds={likedSongIds}
                                    toggleLikeSong={toggleLikeSong}
                                    size={20}
                                    style={{ marginLeft: '4px' }}
                                />
                            )}

                            <div style={{ flex: 1 }} />

                            {/* Controls */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                {/* Shuffle */}
                                <button
                                    onClick={toggleShuffle}
                                    className={`player-icon-btn ske-spring-btn ${shuffleMode ? 'active' : ''}`}
                                    title={shuffleMode ? "Shuffle: On" : "Shuffle: Off"}
                                >
                                    <Shuffle size={14} />
                                </button>

                                {/* Previous */}
                                <button
                                    onClick={handlePrevious}
                                    disabled={!currentSong}
                                    className="player-icon-btn ske-spring-btn"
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
                                    className="player-icon-btn ske-spring-btn"
                                    title="Next"
                                >
                                    <SkipForward size={14} fill="currentColor" />
                                </button>

                                {/* Repeat */}
                                <button
                                    onClick={toggleRepeat}
                                    className={`player-icon-btn ske-spring-btn ${repeatMode !== 'none' && repeatMode !== 'off' ? 'active' : ''}`}
                                    title={`Repeat: ${repeatMode}`}
                                >
                                    {repeatMode === 'one' ? (
                                        <Repeat1 size={14} />
                                    ) : (
                                        <Repeat size={14} />
                                    )}
                                </button>
                            </div>

                            {/* Queue Toggle */}
                            <button
                                onClick={toggleQueue}
                                className={`player-icon-btn ske-spring-btn ${isQueueOpen ? 'active' : ''}`}
                                title={isQueueOpen ? "Close Queue" : "Open Queue"}
                                style={{
                                    color: isQueueOpen ? colors.accent : colors.inkMuted,
                                    background: isQueueOpen ? `${colors.accent}18` : 'transparent',
                                    borderRadius: '8px',
                                    padding: '6px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                    border: 'none',
                                }}
                            >
                                <ListMusic size={16} />
                            </button>

                            {/* Divider */}
                            <div style={{ width: '1px', height: '16px', background: isDark ? 'rgba(255,255,255,0.1)' : colors.border, margin: '0 4px' }} />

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
                                    className="player-icon-btn"
                                    aria-label={volume === 0 ? "Unmute" : "Mute"}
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

                        {/* Progress Bar Row Below (Preserved User's Loved Layout Structure) */}
                        {currentSong && (
                            <div style={{ padding: '4px 20px 14px 20px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <span style={{
                                        fontFamily: fonts.mono,
                                        fontSize: '0.68rem',
                                        fontWeight: 600,
                                        color: colors.inkMuted,
                                        width: '32px',
                                        textAlign: 'right',
                                        lineHeight: 1,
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
                                            height: '16px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            cursor: 'pointer',
                                            position: 'relative',
                                            outline: 'none',
                                        }}
                                    >
                                        <div
                                            style={{
                                                width: '100%',
                                                height: progressHovered ? '6px' : '4px',
                                                borderRadius: '3px',
                                                position: 'relative',
                                                background: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)',
                                                transition: 'height 150ms ease, background-color 0.2s ease',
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
                                                        transform: 'translate(-50%, -8px)',
                                                        background: isDark ? 'rgba(20, 16, 14, 0.95)' : 'rgba(255, 255, 255, 0.96)',
                                                        border: `1px solid ${isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)'}`,
                                                        backdropFilter: 'blur(12px)',
                                                        WebkitBackdropFilter: 'blur(12px)',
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
                                                    transform: progressHovered ? 'translate(-50%, -50%) scale(1.3)' : 'translate(-50%, -50%) scale(1)',
                                                    width: '10px',
                                                    height: '10px',
                                                    borderRadius: '50%',
                                                    background: isDark ? colors.paperDark : '#ffffff',
                                                    border: `1.5px solid ${accentColor}`,
                                                    boxShadow: progressHovered ? `0 2px 6px ${accentColor}40, var(--shadow-ske-xs)` : 'var(--shadow-ske-xs)',
                                                    transition: 'transform 200ms ease, box-shadow 0.2s ease, border-color 0.2s ease',
                                                }}
                                            />
                                        </div>
                                    </div>
                                    <span style={{
                                        fontFamily: fonts.mono,
                                        fontSize: '0.68rem',
                                        fontWeight: 600,
                                        color: colors.inkLight,
                                        width: '32px',
                                        lineHeight: 1,
                                    }}>
                                        {formatTime(duration)}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>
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
                .player-icon-btn {
                    width: 32px;
                    height: 32px;
                    border-radius: 8px;
                    background: transparent;
                    border: none;
                    box-shadow: none;
                    color: var(--color-ink-muted);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    position: relative;
                    transition: transform 250ms var(--ease-spring), color 0.2s ease, background-color 0.2s ease;
                }
                .player-icon-btn:hover:not(:disabled) {
                    background-color: ${isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)'};
                    color: var(--color-ink);
                    transform: scale(1.15) translateY(-1px);
                }
                .player-icon-btn:active:not(:disabled) {
                    transform: scale(0.95) translateY(1px);
                }
                .player-icon-btn:disabled {
                    opacity: 0.35;
                    cursor: not-allowed;
                }
                .player-icon-btn.active {
                    color: ${accentColor};
                }
            `}</style>
        </div>
    )
}
