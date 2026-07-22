import { useState } from 'react'
import { usePlayer } from '@/context/PlayerContext'
import { useTheme } from '@/context/ThemeContext'
import AudioVisualizer from './AudioVisualizer'
import Tooltip from './Tooltip'

export default function MiniPlayer({ onExpand }) {
    const { colors, fonts, isDark } = useTheme()
    const {
        currentSong,
        isPlaying,
        togglePlay,
        handleNext,
        progress,
        duration,
    } = usePlayer()
    const [isHovered, setIsHovered] = useState(false)

    if (!currentSong) return null

    // Use highest quality image available - check both .link and .url
    const imageUrl = currentSong?.image?.[2]?.link || currentSong?.image?.[2]?.url ||
        currentSong?.image?.[1]?.link || currentSong?.image?.[1]?.url ||
        currentSong?.image?.[0]?.link || currentSong?.image?.[0]?.url ||
        currentSong?.imageUrl || ''
    const progressPercent = duration ? (progress / duration) * 100 : 0

    return (
        <div
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="ske-float ske-textured"
            style={{
                position: 'fixed',
                bottom: '16px',
                right: '16px',
                zIndex: 150,
                width: '288px',
                background: isDark
                    ? 'linear-gradient(145deg, rgba(22, 18, 16, 0.94) 0%, rgba(32, 28, 26, 0.94) 100%)'
                    : 'linear-gradient(145deg, rgba(255, 253, 250, 0.97) 0%, rgba(245, 242, 235, 0.97) 100%)',
                borderRadius: '18px',
                border: `1px solid ${isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.92)'}`,
                backdropFilter: 'blur(32px) saturate(200%)',
                WebkitBackdropFilter: 'blur(32px) saturate(200%)',
                boxShadow: isHovered
                    ? `0 24px 56px rgba(0,0,0,0.45), 0 8px 24px ${colors.accent}25, inset 0 1px 0 rgba(255,255,255,0.18)`
                    : `0 12px 36px rgba(0,0,0,0.3), 0 4px 12px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.14)`,
                overflow: 'visible',
                transition: 'all 350ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                transform: isHovered ? 'translateY(-8px) scale(1.04)' : 'translateY(0) scale(1)',
                cursor: 'pointer',
            }}
            onClick={onExpand}
        >
            {/* Progress Bar */}
            <div 
                className="ske-recessed"
                style={{
                    height: isHovered ? '5px' : '3px',
                    background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)',
                    position: 'relative',
                    borderRadius: '18px 18px 0 0',
                    overflow: 'hidden',
                    transition: 'height 200ms ease',
                }}
            >
                <div style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    height: '100%',
                    width: `${progressPercent}%`,
                    background: `linear-gradient(90deg, ${colors.accent}bb 0%, ${colors.accent} 60%, ${colors.accent}dd 100%)`,
                    transition: 'width 0.1s linear',
                    borderRadius: '18px',
                }} />
                
                <div style={{
                    position: 'absolute',
                    top: '50%',
                    left: `${progressPercent}%`,
                    transform: 'translate(-50%, -50%)' + (isHovered ? ' scale(1)' : ' scale(0)'),
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    background: '#fff',
                    border: `2px solid ${colors.accent}`,
                    boxShadow: `0 0 8px ${colors.accent}88, 0 1px 4px rgba(0,0,0,0.3)`,
                    transition: 'transform 200ms var(--ease-spring)',
                }} />
            </div>

            <div style={{
                padding: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
            }}>
                {/* Album Art */}
                <div 
                    className="ske-art"
                    style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: '10px',
                        overflow: 'hidden',
                        flexShrink: 0,
                        background: colors.paperDark,
                        position: 'relative',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
                        transform: isHovered ? 'scale(1.04)' : 'scale(1)',
                        transition: 'transform 300ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                    }}
                >
                    {imageUrl && (
                        <img src={imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    )}
                    {isPlaying && (
                        <div style={{
                            position: 'absolute',
                            inset: 0,
                            background: 'rgba(0,0,0,0.3)',
                            backdropFilter: 'blur(4px)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}>
                            <AudioVisualizer compact />
                        </div>
                    )}
                </div>

                {/* Song Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                    {currentSong.name && currentSong.name.length > 20 ? (
                        <Tooltip text={currentSong.name}>
                            <div style={{
                                fontFamily: fonts.primary,
                                fontWeight: 600,
                                fontSize: '0.85rem',
                                color: colors.ink,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                            }}>
                                {currentSong.name}
                            </div>
                        </Tooltip>
                    ) : (
                        <div style={{
                            fontFamily: fonts.primary,
                            fontWeight: 600,
                            fontSize: '0.85rem',
                            color: colors.ink,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                        }}>
                            {currentSong.name}
                        </div>
                    )}
                    {currentSong.primaryArtists && currentSong.primaryArtists.length > 28 ? (
                        <Tooltip text={currentSong.primaryArtists}>
                            <div style={{
                                fontFamily: fonts.mono,
                                fontSize: '0.7rem',
                                color: colors.inkMuted,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                            }}>
                                {currentSong.primaryArtists}
                            </div>
                        </Tooltip>
                    ) : (
                        <div style={{
                            fontFamily: fonts.mono,
                            fontSize: '0.7rem',
                            color: colors.inkMuted,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                        }}>
                            {currentSong.primaryArtists}
                        </div>
                    )}
                </div>

                {/* Controls */}
                <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                    <button
                        onClick={(e) => {
                            e.stopPropagation()
                            togglePlay()
                        }}
                        className="ske-raised-xs"
                        style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            background: colors.accent,
                            backgroundImage: 'var(--background-image-ske-button)',
                            border: '1px solid rgba(255,255,255,0.22)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'transform 0.15s var(--ease-premium)',
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.transform = 'scale(1.12)'
                            e.currentTarget.style.boxShadow = `0 0 16px ${colors.accent}66`
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.transform = 'scale(1)'
                            e.currentTarget.style.boxShadow = 'none'
                        }}
                        onMouseDown={(e) => { e.currentTarget.style.transform = 'scale(0.92)' }}
                    >
                        {isPlaying ? (
                            <svg width="12" height="12" viewBox="0 0 24 24" fill={colors.paper}>
                                <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                            </svg>
                        ) : (
                            <svg width="12" height="12" viewBox="0 0 24 24" fill={colors.paper}>
                                <path d="M8 5v14l11-7L8 5z" />
                            </svg>
                        )}
                    </button>

                    <button
                        onClick={(e) => {
                            e.stopPropagation()
                            handleNext()
                        }}
                        className="ske-raised-xs"
                        style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            background: colors.paperDark,
                            backgroundImage: 'var(--background-image-ske-button)',
                            border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.70)'}`,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: colors.ink,
                            transition: 'transform 0.15s var(--ease-premium)',
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.transform = 'scale(1.12)'
                            e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.transform = 'scale(1)'
                            e.currentTarget.style.background = colors.paperDark
                        }}
                        onMouseDown={(e) => { e.currentTarget.style.transform = 'scale(0.92)' }}
                    >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M6 4l12 8-12 8V4zm12 0v16h2V4h-2z" />
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    )
}
