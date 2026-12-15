import { useState, useEffect } from 'react'
import { usePlayer } from '@/context/PlayerContext'
import { useTheme } from '@/context/ThemeContext'
import { useResponsive } from '@/hooks/useResponsive'
import { Sliders, HelpCircle, ToggleLeft, ToggleRight, Info } from 'lucide-react'

export default function DSPPanel({ immersive = false }) {
    const { colors, fonts, isDark: themeDark } = useTheme()
    const isDark = immersive ? true : themeDark
    const { isMobile } = useResponsive()
    const {
        eqGains,
        setEqGain,
        eqPreset,
        setEqPreset,
        reverbEnabled,
        toggleReverb,
        reverbMix,
        setReverbMix,
        reverbType,
        setReverbType,
        vocalReducerEnabled,
        toggleVocalReducer,
        customEqPresets = [],
        saveCustomEqPreset,
        deleteCustomEqPreset
    } = usePlayer()

    const frequencies = ['60Hz', '230Hz', '910Hz', '4kHz', '14kHz']
    const bandLabels = {
        '60Hz': 'Sub-Bass',
        '230Hz': 'Bass Body',
        '910Hz': 'Vocal Mid',
        '4kHz': 'Presence',
        '14kHz': 'Air'
    }
    const reverbTypes = ['Cozy Room', 'Concert Hall', 'Cathedral', 'Deep Cave']
    const basePresets = ['Flat', 'Bass Boost', 'Vocal Boost', 'Acoustic', 'Treble Boost']
    const presets = [...basePresets, ...customEqPresets.map(p => p.name)]
    const [customPresetName, setCustomPresetName] = useState('')
    const [hoveredSliderIndex, setHoveredSliderIndex] = useState(null)

    const glassPanelStyle = immersive
        ? {
            background: 'rgba(0,0,0,0.22)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '16px',
            padding: '18px',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
        }
        : {
            background: isDark ? 'rgba(20, 17, 15, 0.94)' : 'rgba(255, 253, 250, 0.97)',
            backdropFilter: 'blur(32px) saturate(200%)',
            WebkitBackdropFilter: 'blur(32px) saturate(200%)',
            border: isDark ? '1px solid rgba(255, 255, 255, 0.12)' : '1px solid rgba(255, 255, 255, 0.9)',
            borderRadius: '20px',
            padding: '20px',
            boxShadow: isDark
                ? '0 24px 64px rgba(0,0,0,0.6), 0 8px 24px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)'
                : '0 20px 56px rgba(26,22,20,0.15), 0 6px 20px rgba(26,22,20,0.08), inset 0 1.5px 0 #ffffff',
        }

    const dropdownStyle = {
        padding: isMobile ? '10px 12px' : '8px 12px',
        backgroundColor: isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(0,0,0,0.05)',
        color: isDark ? '#fff' : colors.ink,
        border: isDark ? '1px solid rgba(255, 255, 255, 0.12)' : '1px solid rgba(0, 0, 0, 0.1)',
        borderRadius: '12px',
        fontSize: isMobile ? '16px' : '13px',
        fontFamily: fonts?.primary || 'sans-serif',
        cursor: 'pointer',
        outline: 'none',
        transition: 'all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
    }

    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            height: '100%',
            overflowY: 'auto',
            paddingRight: '4px',
            boxSizing: 'border-box'
        }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: immersive ? '4px 4px 8px' : 0 }}>
                <Sliders size={18} style={{ color: 'var(--color-accent)' }} />
                <span style={{
                    fontFamily: fonts?.display,
                    fontWeight: 800,
                    fontSize: immersive ? '13px' : '15px',
                    letterSpacing: immersive ? '0.08em' : '0.03em',
                    textTransform: immersive ? 'uppercase' : 'none',
                    color: immersive ? 'rgba(255,255,255,0.85)' : undefined,
                }}>
                    {immersive ? 'Studio DSP' : 'DSP AUDIO EFFECTS'}
                </span>
            </div>

            {/* 1. Equalizer Section */}
            <div style={glassPanelStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'rgba(255,255,255,0.7)', fontFamily: fonts?.primary }}>
                        Studio Equalizer
                    </span>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <select
                            value={eqPreset}
                            onChange={(e) => setEqPreset(e.target.value)}
                            style={dropdownStyle}
                        >
                            {presets.map(p => (
                                <option key={p} value={p} style={{ backgroundColor: '#181818' }}>{p} Preset</option>
                            ))}
                        </select>
                        
                        {!basePresets.includes(eqPreset) && (
                            <button
                                onClick={() => {
                                    deleteCustomEqPreset(eqPreset)
                                    setEqPreset('Flat')
                                }}
                                style={{
                                    background: 'transparent',
                                    border: 'none',
                                    color: '#FF4F4F',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: '4px',
                                    opacity: 0.8,
                                    transition: 'opacity 0.2s'
                                }}
                                title="Delete this custom preset"
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                    <line x1="10" y1="11" x2="10" y2="17" />
                                    <line x1="14" y1="11" x2="14" y2="17" />
                                </svg>
                            </button>
                        )}
                    </div>
                </div>

                {/* EQ Sliders Grid */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    height: isMobile ? '180px' : '155px',
                    padding: '12px 4px 10px',
                    background: 'rgba(0, 0, 0, 0.15)',
                    borderRadius: '12px',
                    border: '1px solid rgba(0,0,0,0.2)'
                }}>
                    {frequencies.map((freq, index) => {
                        const gain = eqGains[index] || 0;
                        const isHovered = hoveredSliderIndex === index;
                        return (
                            <div 
                                key={freq} 
                                onMouseEnter={() => setHoveredSliderIndex(index)}
                                onMouseLeave={() => setHoveredSliderIndex(null)}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    height: '100%',
                                    flex: 1,
                                    cursor: 'ns-resize'
                                }}
                            >
                                {/* Slider value display */}
                                <span style={{
                                    fontSize: '10px',
                                    color: isHovered ? 'var(--color-accent)' : 'rgba(255,255,255,0.4)',
                                    fontFamily: fonts?.mono,
                                    marginBottom: '4px',
                                    fontWeight: isHovered ? '700' : '400',
                                    transition: 'color 0.2s ease'
                                }}>
                                    {gain > 0 ? `+${gain}` : gain}dB
                                </span>

                                {/* Slider track */}
                                <div style={{
                                    position: 'relative',
                                    height: isMobile ? '100px' : '80px',
                                    width: isMobile ? '28px' : '18px',
                                    display: 'flex',
                                    justifyContent: 'center',
                                    cursor: 'ns-resize',
                                    // Ensure touch target is large enough on mobile
                                    touchAction: 'none',
                                }}>
                                    {/* Skeuomorphic groove */}
                                    <div style={{
                                        position: 'absolute',
                                        width: '4px',
                                        height: '100%',
                                        background: 'rgba(0,0,0,0.5)',
                                        border: '1px solid rgba(255,255,255,0.05)',
                                        borderRadius: '2px',
                                    }} />

                                    {/* Active Track Highlight */}
                                    <div style={{
                                        position: 'absolute',
                                        bottom: 0,
                                        width: '4px',
                                        height: `${((gain + 12) / 24) * 100}%`,
                                        background: 'var(--color-accent)',
                                        borderRadius: '2px',
                                        boxShadow: isHovered ? '0 0 10px var(--color-accent)' : '0 0 6px var(--color-accent)',
                                        pointerEvents: 'none',
                                        transition: 'box-shadow 0.2s ease'
                                    }} />

                                    {/* Range Input element overlayed vertically */}
                                    <input
                                        type="range"
                                        min="-12"
                                        max="12"
                                        step="1"
                                        value={gain}
                                        onChange={(e) => setEqGain(index, parseInt(e.target.value, 10))}
                                        style={{
                                            writingMode: 'bt-lr', /* Webkit vertical style */
                                            WebkitAppearance: 'slider-vertical', /* Native Vertical Slider */
                                            width: '100%',
                                            height: '100%',
                                            opacity: 0, /* Hide standard track and thumb, use overlays */
                                            cursor: 'ns-resize',
                                            margin: 0
                                        }}
                                    />

                                    {/* Skeuomorphic Knob Thumb */}
                                    <div style={{
                                        position: 'absolute',
                                        bottom: `calc(${((gain + 12) / 24) * 100}% - 8px)`,
                                        width: '16px',
                                        height: '14px',
                                        borderRadius: '4px',
                                        background: 'linear-gradient(135deg, #4d4d4d 0%, #262626 100%)',
                                        border: isHovered ? '1px solid var(--color-accent)' : '1px solid rgba(255,255,255,0.15)',
                                        boxShadow: isHovered 
                                            ? '0 0 8px var(--color-accent), 0 2px 6px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.2)' 
                                            : '0 2px 6px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.2)',
                                        pointerEvents: 'none',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        transition: 'all 0.2s ease'
                                    }}>
                                        {/* Center Indicator Notch */}
                                        <div style={{ 
                                            width: '8px', 
                                            height: '2px', 
                                            background: 'var(--color-accent)', 
                                            opacity: isHovered ? 1 : 0.8,
                                            boxShadow: isHovered ? '0 0 4px var(--color-accent)' : 'none',
                                            transition: 'all 0.2s ease'
                                        }} />
                                    </div>
                                </div>

                                <span style={{
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    color: isHovered ? '#fff' : 'rgba(255,255,255,0.6)',
                                    marginTop: '8px',
                                    fontFamily: fonts?.primary,
                                    transition: 'color 0.2s ease'
                                }}>
                                    {freq}
                                </span>
                                <span style={{
                                    fontSize: '8px',
                                    fontWeight: 600,
                                    color: isHovered ? 'var(--color-accent)' : 'rgba(255,255,255,0.3)',
                                    marginTop: '2px',
                                    fontFamily: fonts?.primary,
                                    transition: 'color 0.2s ease',
                                    textAlign: 'center'
                                }}>
                                    {bandLabels[freq]}
                                </span>
                            </div>
                        )
                    })}
                </div>

                {/* Save Custom Preset Form */}
                <div style={{
                    marginTop: '12px',
                    paddingTop: '12px',
                    borderTop: '1px solid rgba(255,255,255,0.06)',
                    display: 'flex',
                    flexDirection: isMobile ? 'column' : 'row',
                    gap: '10px',
                    alignItems: 'center'
                }}>
                    <input
                        type="text"
                        value={customPresetName}
                        onChange={(e) => setCustomPresetName(e.target.value)}
                        placeholder="Save as custom preset..."
                        style={{
                            flex: 1,
                            width: '100%',
                            padding: '8px 12px',
                            backgroundColor: 'rgba(0,0,0,0.3)',
                            color: '#fff',
                            border: '1px solid rgba(255,255,255,0.1)',
                            borderRadius: '8px',
                            fontSize: '12px',
                            outline: 'none',
                            fontFamily: fonts?.primary
                        }}
                    />
                    <button
                        onClick={() => {
                            if (!customPresetName.trim()) return
                            saveCustomEqPreset(customPresetName.trim(), eqGains)
                            setCustomPresetName('')
                        }}
                        disabled={!customPresetName.trim()}
                        style={{
                            width: isMobile ? '100%' : 'auto',
                            padding: '8px 16px',
                            borderRadius: '8px',
                            background: customPresetName.trim() ? 'var(--color-accent)' : 'rgba(255,255,255,0.05)',
                            color: customPresetName.trim() ? '#fff' : 'rgba(255,255,255,0.3)',
                            border: 'none',
                            fontWeight: 600,
                            fontSize: '12px',
                            cursor: customPresetName.trim() ? 'pointer' : 'not-allowed',
                            transition: 'all 0.2s ease',
                            fontFamily: fonts?.primary
                        }}
                    >
                        Save Preset
                    </button>
                </div>
            </div>

            {/* 2. Reverb & Space Section */}
            <div style={glassPanelStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '13px', fontWeight: 600, color: 'rgba(255,255,255,0.7)', fontFamily: fonts?.primary }}>
                            Spatial Reverb
                        </span>
                        <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', marginTop: '2px' }}>
                            Convolver spatial emulation
                        </span>
                    </div>

                    <button
                        onClick={toggleReverb}
                        style={{
                            border: 'none',
                            background: 'none',
                            cursor: 'pointer',
                            color: reverbEnabled ? 'var(--color-accent)' : 'rgba(255,255,255,0.2)',
                            transition: 'color 0.2s',
                            display: 'flex',
                            alignItems: 'center'
                        }}
                    >
                        {reverbEnabled ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
                    </button>
                </div>

                {reverbEnabled && (
                    <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        padding: '12px',
                        background: 'rgba(0,0,0,0.15)',
                        borderRadius: '12px',
                        border: '1px solid rgba(0,0,0,0.2)',
                        animation: 'cardFadeIn 0.3s ease-out'
                    }}>
                        {/* Reverb Type Select */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)', fontWeight: 500 }}>
                                Environment
                            </span>
                            <select
                                value={reverbType}
                                onChange={(e) => setReverbType(e.target.value)}
                                style={{ ...dropdownStyle, padding: '4px 10px', fontSize: '12px' }}
                            >
                                {reverbTypes.map(t => (
                                    <option key={t} value={t} style={{ backgroundColor: '#181818' }}>{t}</option>
                                ))}
                            </select>
                        </div>

                        {/* Wet Mix Slider */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                                <span style={{ color: 'rgba(255,255,255,0.5)' }}>Wet Mix</span>
                                <span style={{ color: 'var(--color-accent)', fontFamily: fonts?.mono }}>
                                    {Math.round(reverbMix * 100)}%
                                </span>
                            </div>

                            <input
                                type="range"
                                min="0.0"
                                max="0.8"
                                step="0.05"
                                value={reverbMix}
                                onChange={(e) => setReverbMix(parseFloat(e.target.value))}
                                style={{
                                    width: '100%',
                                    accentColor: 'var(--color-accent)',
                                    height: '6px',
                                    borderRadius: '3px',
                                    cursor: 'pointer',
                                    backgroundColor: 'rgba(0,0,0,0.4)',
                                    border: 'none',
                                    outline: 'none'
                                }}
                            />
                        </div>
                    </div>
                )}
            </div>

            {/* 3. Vocal Reducer (Karaoke) */}
            <div style={{
                ...glassPanelStyle,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
            }}>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'rgba(255,255,255,0.7)', fontFamily: fonts?.primary }}>
                        Vocal Reducer (Karaoke)
                    </span>
                    <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', marginTop: '2px', maxWidth: '80%' }}>
                        Inverts center channel frequencies to filter out vocals.
                    </span>
                </div>

                <button
                    onClick={toggleVocalReducer}
                    style={{
                        border: 'none',
                        background: 'none',
                        cursor: 'pointer',
                        color: vocalReducerEnabled ? 'var(--color-accent)' : 'rgba(255,255,255,0.2)',
                        transition: 'color 0.2s',
                        display: 'flex',
                        alignItems: 'center'
                    }}
                >
                    {vocalReducerEnabled ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
                </button>
            </div>
            
            {/* Info Footer */}
            <div style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '8px 12px',
                borderRadius: '10px',
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid rgba(255,255,255,0.03)'
            }}>
                <Info size={14} style={{ color: 'rgba(255,255,255,0.3)', marginTop: '1px', flexShrink: 0 }} />
                <span style={{ fontSize: '10.5px', color: 'rgba(255,255,255,0.35)', lineHeight: 1.45 }}>
                    These filters use real-time hardware-accelerated Web Audio processing. Keep levels balanced to prevent clipping.
                </span>
            </div>
        </div>
    )
}
