import { Component } from 'react'

// HOC to inject theme context into class component
const withTheme = (WrappedComponent) => {
    return (props) => {
        // Access theme from localStorage or use default
        const isDark = localStorage.getItem('theme') === 'dark'
        const colors = isDark ? {
            paper: '#1A1614',
            paperDark: '#0F0E0D',
            paperDarker: '#0A0908',
            ink: '#FAF7F2',
            inkLight: '#9C948B',
            inkMuted: '#6B635B',
            accent: '#C45C3E',
            rule: '#2A2522',
        } : {
            paper: '#FAF7F2',
            paperDark: '#E5DFD7',
            paperDarker: '#D4CCC1',
            ink: '#1A1614',
            inkLight: '#6B635B',
            inkMuted: '#9C948B',
            accent: '#C45C3E',
            rule: '#E5DFD7',
        }
        const fonts = {
            display: "'Syne', system-ui, sans-serif",
            primary: "'Sora', system-ui, sans-serif",
            mono: "'Space Grotesk', 'Courier New', monospace",
        }
        return <WrappedComponent {...props} colors={colors} fonts={fonts} isDark={isDark} />
    }
}

class ErrorBoundary extends Component {
    constructor(props) {
        super(props)
        this.state = { hasError: false, error: null }
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error }
    }

    handleReset = () => {
        this.setState({ hasError: false, error: null })
        window.location.reload()
    }

    render() {
        if (this.state.hasError) {
            const { colors, fonts, isDark } = this.props

            return (
                <div style={{
                    minHeight: '100vh',
                    background: colors.paper,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 'clamp(20px, 5vw, 32px)',
                    position: 'relative',
                    overflow: 'hidden',
                }}>
                    {/* Animated Background Pattern */}
                    <div style={{
                        position: 'absolute',
                        inset: 0,
                        opacity: 0.04,
                        background: `radial-gradient(circle at 20% 50%, ${colors.accent} 0%, transparent 50%),
                                   radial-gradient(circle at 80% 50%, ${colors.accent} 0%, transparent 50%)`,
                        animation: 'pulse 6s ease-in-out infinite',
                    }} />

                    {/* Floating orbs */}
                    <div style={{
                        position: 'absolute',
                        top: '20%',
                        left: '10%',
                        width: '120px',
                        height: '120px',
                        borderRadius: '50%',
                        background: `radial-gradient(circle, ${colors.accent}15, transparent)`,
                        animation: 'float 8s ease-in-out infinite',
                    }} />
                    <div style={{
                        position: 'absolute',
                        bottom: '20%',
                        right: '10%',
                        width: '160px',
                        height: '160px',
                        borderRadius: '50%',
                        background: `radial-gradient(circle, ${colors.accent}10, transparent)`,
                        animation: 'float 10s ease-in-out infinite 2s',
                    }} />

                    {/* Error Card */}
                    <div style={{
                        maxWidth: '520px',
                        width: '100%',
                        background: isDark
                            ? 'rgba(28, 24, 22, 0.92)'
                            : 'rgba(255, 253, 250, 0.95)',
                        border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(255,255,255,0.8)',
                        borderRadius: 'clamp(18px, 4vw, 26px)',
                        padding: 'clamp(32px, 6vw, 48px)',
                        backdropFilter: 'blur(28px) saturate(180%)',
                        WebkitBackdropFilter: 'blur(28px) saturate(180%)',
                        boxShadow: isDark
                            ? '0 28px 72px rgba(0,0,0,0.65), 0 10px 30px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.1)'
                            : '0 24px 64px rgba(26,22,20,0.18), 0 8px 28px rgba(26,22,20,0.1), inset 0 1px 0 #ffffff',
                        textAlign: 'center',
                        position: 'relative',
                        zIndex: 1,
                        animation: 'slideUp 0.55s cubic-bezier(0.16, 1, 0.3, 1)',
                    }}>
                        {/* Error Icon */}
                        <div style={{
                            width: 'clamp(64px, 15vw, 80px)',
                            height: 'clamp(64px, 15vw, 80px)',
                            margin: '0 auto 24px',
                            background: `linear-gradient(135deg, ${colors.accent}30, ${colors.accent}12)`,
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            position: 'relative',
                            boxShadow: `0 0 32px ${colors.accent}28, inset 0 1px 0 rgba(255,255,255,0.2)`,
                            animation: 'iconBounce 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55)',
                        }}>
                            <div style={{
                                position: 'absolute',
                                inset: '-8px',
                                borderRadius: '50%',
                                border: `2px solid ${colors.accent}30`,
                                animation: 'ripple 2s ease-out infinite',
                            }} />
                            <div style={{
                                position: 'absolute',
                                inset: '-18px',
                                borderRadius: '50%',
                                border: `1.5px solid ${colors.accent}16`,
                                animation: 'ripple 2s ease-out infinite 0.5s',
                            }} />
                            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth="2">
                                <circle cx="12" cy="12" r="10" />
                                <line x1="12" y1="8" x2="12" y2="12" />
                                <line x1="12" y1="16" x2="12.01" y2="16" />
                            </svg>
                        </div>

                        {/* Title */}
                        <h1 style={{
                            fontFamily: fonts.display,
                            fontSize: 'clamp(1.8rem, 5vw, 2.4rem)',
                            fontWeight: 800,
                            color: colors.ink,
                            marginBottom: '12px',
                            letterSpacing: '-0.02em',
                        }}>
                            Oops! Something Broke
                        </h1>

                        {/* Description */}
                        <p style={{
                            fontFamily: fonts.primary,
                            fontSize: 'clamp(0.9rem, 2.5vw, 1rem)',
                            color: colors.inkLight,
                            marginBottom: '8px',
                            lineHeight: 1.6,
                        }}>
                            An unexpected error occurred while playing your music.
                        </p>
                        <p style={{
                            fontFamily: fonts.mono,
                            fontSize: 'clamp(0.75rem, 2vw, 0.85rem)',
                            color: colors.inkMuted,
                            marginBottom: '32px',
                            lineHeight: 1.5,
                        }}>
                            Don't worry, your playback session is safe. Let's get you back on track.
                        </p>

                        {/* Error Details (Collapsed) */}
                        {this.state.error && (
                            <details style={{
                                marginBottom: '32px',
                                textAlign: 'left',
                                background: colors.paperDark,
                                padding: '16px',
                                borderRadius: '12px',
                                border: `1px solid ${colors.rule}`,
                            }}>
                                <summary style={{
                                    fontFamily: fonts.mono,
                                    fontSize: '0.8rem',
                                    color: colors.inkLight,
                                    cursor: 'pointer',
                                    userSelect: 'none',
                                }}>
                                    Technical Details
                                </summary>
                                <pre style={{
                                    fontFamily: fonts.mono,
                                    fontSize: '0.7rem',
                                    color: colors.inkMuted,
                                    marginTop: '12px',
                                    overflow: 'auto',
                                    maxHeight: '150px',
                                    lineHeight: 1.5,
                                }}>
                                    {this.state.error.toString()}
                                </pre>
                            </details>
                        )}

                        {/* Action Buttons */}
                        <div style={{
                            display: 'flex',
                            gap: 'clamp(12px, 3vw, 16px)',
                            justifyContent: 'center',
                            flexWrap: 'wrap',
                        }}>
                            <button
                                onClick={this.handleReset}
                                style={{
                                    padding: 'clamp(12px, 3vw, 14px) clamp(24px, 6vw, 32px)',
                                    background: `linear-gradient(135deg, ${colors.accent} 0%, ${isDark ? '#e87a5a' : '#B84832'} 100%)`,
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: 'clamp(10px, 2.5vw, 13px)',
                                    fontFamily: fonts.mono,
                                    fontSize: 'clamp(0.8rem, 2vw, 0.9rem)',
                                    fontWeight: 700,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.07em',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
                                    boxShadow: `0 6px 20px ${colors.accent}55, inset 0 1px 0 rgba(255,255,255,0.25)`,
                                    position: 'relative',
                                    overflow: 'hidden',
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = 'translateY(-3px) scale(1.02)'
                                    e.currentTarget.style.boxShadow = `0 10px 28px ${colors.accent}70, inset 0 1px 0 rgba(255,255,255,0.3)`
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = 'translateY(0) scale(1)'
                                    e.currentTarget.style.boxShadow = `0 6px 20px ${colors.accent}55, inset 0 1px 0 rgba(255,255,255,0.25)`
                                }}
                                onMouseDown={(e) => { e.currentTarget.style.transform = 'translateY(1px) scale(0.98)' }}
                            >
                                Retry
                            </button>
                            <button
                                onClick={() => window.location.href = '/'}
                                style={{
                                    padding: 'clamp(12px, 3vw, 14px) clamp(24px, 6vw, 32px)',
                                    background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                                    color: colors.ink,
                                    border: isDark ? '1px solid rgba(255,255,255,0.12)' : `1px solid ${colors.rule}`,
                                    borderRadius: 'clamp(10px, 2.5vw, 13px)',
                                    fontFamily: fonts.mono,
                                    fontSize: 'clamp(0.8rem, 2vw, 0.9rem)',
                                    fontWeight: 700,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.07em',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
                                    backdropFilter: 'blur(8px)',
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.07)'
                                    e.currentTarget.style.transform = 'translateY(-3px) scale(1.02)'
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'
                                    e.currentTarget.style.transform = 'translateY(0) scale(1)'
                                }}
                                onMouseDown={(e) => { e.currentTarget.style.transform = 'translateY(1px) scale(0.98)' }}
                            >
                                Go Home
                            </button>
                        </div>

                        {/* Helper Text */}
                        <p style={{
                            fontFamily: fonts.mono,
                            fontSize: 'clamp(0.7rem, 1.8vw, 0.75rem)',
                            color: colors.inkMuted,
                            marginTop: '24px',
                        }}>
                            If this keeps happening, try clearing your browser cache
                        </p>
                    </div>

                    <style>{`
                        @keyframes slideUp {
                            from {
                                opacity: 0;
                                transform: translateY(30px);
                            }
                            to {
                                opacity: 1;
                                transform: translateY(0);
                            }
                        }

                        @keyframes float {
                            0%, 100% {
                                transform: translateY(0px);
                            }
                            50% {
                                transform: translateY(-10px);
                            }
                        }

                        @keyframes ripple {
                            0% {
                                opacity: 0.6;
                                transform: scale(1);
                            }
                            100% {
                                opacity: 0;
                                transform: scale(1.5);
                            }
                        }

                        @keyframes pulse {
                            0%, 100% {
                                opacity: 0.03;
                            }
                            50% {
                                opacity: 0.06;
                            }
                        }

                        @keyframes iconBounce {
                            0% {
                                transform: scale(0) rotate(-180deg);
                                opacity: 0;
                            }
                            50% {
                                transform: scale(1.1) rotate(0deg);
                            }
                            100% {
                                transform: scale(1) rotate(0deg);
                                opacity: 1;
                            }
                        }
                    `}</style>
                </div>
            )
        }
        return this.props.children
    }
}

export default withTheme(ErrorBoundary)
