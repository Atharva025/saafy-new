import React, { useEffect, useRef, useState } from 'react'
import { Sparkles, ListMusic, TrendingUp, Languages, BookText, Drum, Landmark, PartyPopper, CloudMoon, Heart, Dumbbell, Grid, X } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { useResponsive } from '../hooks/useResponsive'

export default function CategoryRibbon({
  currentUser,
  themed = {},
  discovery = {},
  activeCategory,
  handleCategoryClick,
  style = {}
}) {
  const { colors, fonts, isDark } = useTheme()
  const { isMobile } = useResponsive()
  const containerRef = useRef(null)
  const [sliderStyle, setSliderStyle] = useState({ left: 0, width: 0, opacity: 0 })
  const [showGridModal, setShowGridModal] = useState(false)

  const items = [
    { id: 'section-for-you', label: 'For You', icon: Sparkles, color: '#E07356' },
    { id: 'section-playlists', label: 'My Playlists', icon: ListMusic, condition: currentUser !== null, color: '#4EA5D9' },
    { id: 'section-trending', label: 'Trending', icon: TrendingUp, condition: themed.trending?.songs && themed.trending.songs.length > 0, color: '#FFB800' },
    { id: 'section-hindi', label: 'Hindi', icon: Languages, color: '#56E09E' },
    { id: 'section-english', label: 'English', icon: BookText, color: '#A056E0' },
    { id: 'section-punjabi', label: 'Punjabi', icon: Drum, color: '#E0568B' },
    { id: 'section-marathi', label: 'Marathi', icon: Landmark, condition: discovery.marathi?.songs && discovery.marathi.songs.length > 0, color: '#56E0D0' },
    { id: 'section-party', label: 'Party', icon: PartyPopper, condition: themed.party?.songs && themed.party.songs.length > 0, color: '#E05656' },
    { id: 'section-chill', label: 'Chill', icon: CloudMoon, condition: themed.chill?.songs && themed.chill.songs.length > 0, color: '#567EE0' },
    { id: 'section-romantic', label: 'Romantic', icon: Heart, condition: themed.romantic?.songs && themed.romantic.songs.length > 0, color: '#E056AE' },
    { id: 'section-workout', label: 'Workout', icon: Dumbbell, condition: themed.workout?.songs && themed.workout.songs.length > 0, color: '#8BE056' },
  ]

  // Track position of active tab and slide background smoothly
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const updateSlider = () => {
      const activeBtn = container.querySelector('.premium-genre-tab.active')
      if (activeBtn) {
        setSliderStyle({
          left: activeBtn.offsetLeft,
          width: activeBtn.offsetWidth,
          opacity: 1
        })
        // Smoothly center the active tab inside the scrollable container if overflowed
        activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
      } else {
        setSliderStyle(prev => ({ ...prev, opacity: 0 }))
      }
    }

    // Run layout measuring on next paint to ensure dimensions are accurate
    const frameId = requestAnimationFrame(updateSlider)
    return () => cancelAnimationFrame(frameId)
  }, [activeCategory, currentUser, themed, discovery])

  // Handle window resizing to recalibrate slider position
  useEffect(() => {
    const handleResize = () => {
      const container = containerRef.current
      if (!container) return
      const activeBtn = container.querySelector('.premium-genre-tab.active')
      if (activeBtn) {
        setSliderStyle({
          left: activeBtn.offsetLeft,
          width: activeBtn.offsetWidth,
          opacity: 1
        })
      }
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const RIBBON_STYLES = `
    .category-nav-outer-wrapper {
      display: flex;
      align-items: center;
      width: 100%;
      max-width: 1400px;
      margin: 0 auto;
      gap: 10px;
      position: relative;
    }

    .category-nav-ribbon {
      position: relative !important;
      display: flex !important;
      align-items: center !important;
      gap: 4px !important;
      padding: 4px !important;
      border-radius: 99px !important;
      background: ${isDark ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.03)'} !important;
      border: 1px solid ${isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.06)'} !important;
      flex: 1 !important;
      overflow-x: auto !important;
      scrollbar-width: none !important;
      -webkit-overflow-scrolling: touch !important;
      box-shadow: ${isDark ? 'inset 0 1px 2px rgba(0,0,0,0.3)' : 'inset 0 1px 2px rgba(0,0,0,0.05)'} !important;
      z-index: 10 !important;
      margin-bottom: 0px !important;
      /* Visual horizontal fade mask to show scroll overflow */
      mask-image: linear-gradient(to right, transparent, #fff 16px, #fff calc(100% - 16px), transparent);
      -webkit-mask-image: linear-gradient(to right, transparent, #fff 16px, #fff calc(100% - 16px), transparent);
    }
    .category-nav-ribbon::-webkit-scrollbar {
      display: none;
    }
    @media (min-width: 1024px) {
      .category-nav-ribbon {
        justify-content: flex-start;
        width: max-content;
        flex: none !important;
        margin: 0 auto !important;
      }
      .category-nav-outer-wrapper {
        justify-content: center;
      }
    }

    .genre-sliding-indicator {
      position: absolute;
      top: 4px;
      bottom: 4px;
      border-radius: 99px;
      background: linear-gradient(135deg, ${colors.accent} 0%, ${isDark ? '#F28C6E' : '#A84030'} 100%);
      box-shadow: 0 4px 14px ${colors.accent}45, inset 0 1px 0 rgba(255, 255, 255, 0.15);
      transition: left 350ms cubic-bezier(0.16, 1, 0.3, 1), width 350ms cubic-bezier(0.16, 1, 0.3, 1), opacity 250ms ease;
      z-index: 1;
      pointer-events: none;
    }

    .premium-genre-tab {
      position: relative;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 18px;
      border-radius: 99px;
      background: transparent;
      border: none;
      color: var(--color-ink-muted);
      font-family: ${fonts.primary};
      font-size: 0.78rem;
      font-weight: 600;
      text-transform: none;
      letter-spacing: -0.01em;
      cursor: pointer;
      z-index: 2;
      transition: color 250ms ease, transform 150ms ease;
      user-select: none;
      outline: none;
    }

    .premium-genre-tab svg {
      color: var(--color-ink-light);
      transition: color 250ms ease, transform 200ms ease;
    }

    .premium-genre-tab:hover {
      color: var(--color-ink);
    }
    .premium-genre-tab:hover svg {
      color: var(--color-ink-muted);
      transform: scale(1.05);
    }

    .premium-genre-tab.active {
      color: #ffffff !important;
    }
    .premium-genre-tab.active svg {
      color: #ffffff !important;
      filter: drop-shadow(0 0 3px rgba(255, 255, 255, 0.5));
    }
    .premium-genre-tab:active {
      transform: scale(0.97);
    }

    /* Mobile grid toggle button */
    .category-grid-toggle-btn {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: ${colors.paperDark};
      border: 1px solid ${colors.rule};
      color: ${colors.inkMuted};
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
      box-shadow: var(--shadow-ske-sm);
      transition: all 0.22s var(--ease-spring);
    }
    .category-grid-toggle-btn:active {
      transform: scale(0.92);
      box-shadow: var(--shadow-ske-pressed);
    }

    /* Floating Sheet Overlay */
    .category-drawer-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.65);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      z-index: 999;
      display: flex;
      align-items: flex-end;
      animation: categoryFadeIn 0.25s ease-out;
    }

    .category-drawer-sheet {
      width: 100%;
      background: ${isDark ? 'linear-gradient(135deg, #1f1a18 0%, #292421 100%)' : 'linear-gradient(135deg, #fdfbf9 0%, #f5f2eb 100%)'};
      border-top: 1px solid ${colors.rule};
      border-radius: 24px 24px 0 0;
      padding: 16px 20px 32px 20px;
      max-height: 82dvh;
      overflow-y: auto;
      box-shadow: 0 -12px 36px rgba(0,0,0,0.35);
      display: flex;
      flex-direction: column;
      gap: 20px;
      animation: categorySlideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
    }

    .category-drawer-handle {
      width: 36px;
      height: 4px;
      background: ${colors.rule};
      border-radius: 2px;
      margin: 0 auto;
      opacity: 0.6;
    }

    .category-drawer-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .category-drawer-header h3 {
      font-family: ${fonts.display};
      font-size: 1.15rem;
      font-weight: 800;
      color: ${colors.ink};
      margin: 0;
      letter-spacing: -0.01em;
    }
    .category-drawer-close {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: none;
      background: ${isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'};
      color: ${colors.inkMuted};
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    .category-drawer-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
    }

    .category-drawer-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 18px 12px;
      border-radius: 16px;
      background: ${isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)'};
      border: 1px solid ${colors.rule};
      cursor: pointer;
      transition: all 0.22s var(--ease-spring);
    }
    .category-drawer-card:active {
      transform: scale(0.96);
    }
    .category-drawer-card.active {
      background: ${colors.accentSubtle};
      border-color: ${colors.accent};
    }
    .category-drawer-card.active .card-icon-wrapper {
      background: ${colors.accent};
      color: #ffffff;
      box-shadow: 0 4px 10px ${colors.accent}35;
    }
    .category-drawer-card.active .card-label {
      color: ${colors.accent};
      font-weight: 700;
    }

    .card-icon-wrapper {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'};
      color: ${colors.inkMuted};
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.25s ease;
    }

    .card-label {
      font-family: ${fonts.primary};
      font-size: 0.85rem;
      font-weight: 600;
      color: ${colors.ink};
      transition: all 0.25s ease;
    }

    @keyframes categoryFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes categorySlideUp {
      from { transform: translateY(100%); }
      to { transform: translateY(0); }
    }
  `

  return (
    <>
      <style>{RIBBON_STYLES}</style>
      <div className="category-nav-outer-wrapper" style={style}>
        <nav ref={containerRef} className="category-nav-ribbon" aria-label="Music category list">
          {/* Sliding active track background element */}
          <div 
            className="genre-sliding-indicator"
            style={{
              left: `${sliderStyle.left}px`,
              width: `${sliderStyle.width}px`,
              opacity: sliderStyle.opacity,
            }}
          />

          {items.map((item) => {
            if (item.condition === false) return null
            const Icon = item.icon
            const active = activeCategory === item.id

            return (
              <button
                key={item.id}
                className={`premium-genre-tab ${active ? 'active' : ''}`}
                onClick={() => handleCategoryClick(item.id)}
              >
                <Icon size={14} strokeWidth={2.2} style={{ flexShrink: 0 }} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        {isMobile && (
          <button 
            className="category-grid-toggle-btn"
            onClick={() => setShowGridModal(true)}
            aria-label="View all categories"
          >
            <Grid size={16} />
          </button>
        )}
      </div>

      {/* Floating Bottom Drawer for Mobile Category Selection */}
      {showGridModal && (
        <div className="category-drawer-overlay" onClick={() => setShowGridModal(false)}>
          <div className="category-drawer-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="category-drawer-handle" />
            <div className="category-drawer-header">
              <h3>Explore Genres</h3>
              <button className="category-drawer-close" onClick={() => setShowGridModal(false)}>
                <X size={18} />
              </button>
            </div>
            
            <div className="category-drawer-grid">
              {items.map((item) => {
                if (item.condition === false) return null
                const Icon = item.icon
                const active = activeCategory === item.id
                
                return (
                  <button
                    key={item.id}
                    className={`category-drawer-card ${active ? 'active' : ''}`}
                    onClick={() => {
                      handleCategoryClick(item.id)
                      setShowGridModal(false)
                    }}
                  >
                    <div className="card-icon-wrapper" style={{ color: active ? '#fff' : item.color }}>
                      <Icon size={20} strokeWidth={2.2} />
                    </div>
                    <span className="card-label">{item.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

