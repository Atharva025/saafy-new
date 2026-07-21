import React, { useEffect, useRef, useState } from 'react'
import { Sparkles, ListMusic, TrendingUp, Languages, BookText, Drum, Landmark, PartyPopper, CloudMoon, Heart, Dumbbell, Grid, X, ChevronLeft, ChevronRight, Mic2, Compass } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { useResponsive } from '../hooks/useResponsive'
import { motion, AnimatePresence } from 'framer-motion'

// Custom micro-animation variants for tab icons
const iconVariants = {
  'section-for-you': {
    active: { scale: [1, 1.15, 1], rotate: [0, 15, -15, 0], transition: { repeat: Infinity, duration: 2.2, ease: "easeInOut" } },
    inactive: { scale: 1, rotate: 0 }
  },
  'section-artists': {
    active: { scale: [1, 1.12, 1], transition: { repeat: Infinity, duration: 1.8, ease: "easeInOut" } },
    inactive: { scale: 1 }
  },
  'section-playlists': {
    active: { y: [0, -2, 2, 0], transition: { repeat: Infinity, duration: 1.6, ease: "easeInOut" } },
    inactive: { y: 0 }
  },
  'section-trending': {
    active: { x: [0, 2, 0], y: [0, -2, 0], transition: { repeat: Infinity, duration: 1.4, ease: "easeInOut" } },
    inactive: { x: 0, y: 0 }
  }
}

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
  const [hoveredId, setHoveredId] = useState(null)

  const [showLeftArrow, setShowLeftArrow] = useState(false)
  const [showRightArrow, setShowRightArrow] = useState(false)

  // Primary Main Navigation Sections
  const primaryItems = [
    { id: 'section-for-you', label: 'For You', icon: Sparkles, color: '#E07356', primary: true },
    { id: 'section-artists', label: 'Beloved Artists', icon: Mic2, color: '#C45C3E', path: '/artists', primary: true },
    { id: 'section-playlists', label: 'My Playlists', icon: ListMusic, condition: currentUser !== null, color: '#4EA5D9', primary: true },
    { id: 'section-trending', label: 'Trending', icon: TrendingUp, condition: themed.trending?.songs && themed.trending.songs.length > 0, color: '#FFB800', primary: true },
  ]

  // Secondary Genre / Mood / Language Filters
  const secondaryItems = [
    { id: 'section-hindi', label: 'Hindi', icon: Languages, color: '#56E09E', category: 'Language' },
    { id: 'section-english', label: 'English', icon: BookText, color: '#A056E0', category: 'Language' },
    { id: 'section-punjabi', label: 'Punjabi', icon: Drum, color: '#E0568B', category: 'Language' },
    { id: 'section-marathi', label: 'Marathi', icon: Landmark, condition: discovery.marathi?.songs && discovery.marathi.songs.length > 0, color: '#56E0D0', category: 'Language' },
    { id: 'section-party', label: 'Party', icon: PartyPopper, condition: themed.party?.songs && themed.party.songs.length > 0, color: '#E05656', category: 'Mood' },
    { id: 'section-chill', label: 'Chill', icon: CloudMoon, condition: themed.chill?.songs && themed.chill.songs.length > 0, color: '#567EE0', category: 'Mood' },
    { id: 'section-romantic', label: 'Romantic', icon: Heart, condition: themed.romantic?.songs && themed.romantic.songs.length > 0, color: '#E056AE', category: 'Mood' },
    { id: 'section-workout', label: 'Workout', icon: Dumbbell, condition: themed.workout?.songs && themed.workout.songs.length > 0, color: '#8BE056', category: 'Mood' },
  ]

  const checkScroll = () => {
    const container = containerRef.current
    if (!container) return
    const { scrollLeft, scrollWidth, clientWidth } = container
    setShowLeftArrow(scrollLeft > 6)
    setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 6)
  }

  const scroll = (direction) => {
    const container = containerRef.current
    if (!container) return
    const scrollAmount = container.clientWidth * 0.5
    container.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth'
    })
  }

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const frameId = requestAnimationFrame(checkScroll)
    container.addEventListener('scroll', checkScroll)
    window.addEventListener('resize', checkScroll)
    return () => {
      cancelAnimationFrame(frameId)
      container.removeEventListener('scroll', checkScroll)
      window.removeEventListener('resize', checkScroll)
    }
  }, [currentUser, themed, discovery])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const activeBtn = container.querySelector('.premium-genre-tab.active')
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
    }
    const timeoutId = setTimeout(checkScroll, 350)
    return () => clearTimeout(timeoutId)
  }, [activeCategory])

  const RIBBON_STYLES = `
    .category-nav-outer-wrapper {
      display: flex;
      align-items: center;
      width: 100%;
      max-width: 1400px;
      margin: 0 auto;
      gap: 8px;
      position: relative;
    }

    .category-nav-ribbon {
      position: relative !important;
      display: flex !important;
      align-items: center !important;
      gap: 6px !important;
      padding: 4px 6px !important;
      background: transparent !important;
      border: none !important;
      flex: 1 !important;
      overflow-x: auto !important;
      scrollbar-width: none !important;
      -webkit-overflow-scrolling: touch !important;
      box-shadow: none !important;
      z-index: 10 !important;
      margin-bottom: 0px !important;
      mask-image: linear-gradient(to right, transparent, #fff 16px, #fff calc(100% - 16px), transparent);
      -webkit-mask-image: linear-gradient(to right, transparent, #fff 16px, #fff calc(100% - 16px), transparent);
    }
    .category-nav-ribbon::-webkit-scrollbar {
      display: none;
    }

    .ribbon-scroll-btn {
      position: absolute !important;
      top: 50% !important;
      transform: translateY(-50%) !important;
      width: 30px !important;
      height: 30px !important;
      border-radius: 50% !important;
      background: ${isDark ? 'rgba(32, 28, 25, 0.85)' : 'rgba(255, 255, 255, 0.85)'} !important;
      backdrop-filter: blur(10px) !important;
      -webkit-backdrop-filter: blur(10px) !important;
      border: 1px solid ${colors.rule} !important;
      color: ${colors.ink} !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      cursor: pointer !important;
      z-index: 20 !important;
      box-shadow: 0 4px 12px rgba(0,0,0,0.12) !important;
      transition: all 0.22s var(--ease-spring) !important;
    }
    .ribbon-scroll-btn:hover {
      background: ${colors.paper} !important;
      transform: translateY(-50%) scale(1.08) !important;
      color: ${colors.accent} !important;
    }
    .ribbon-scroll-btn.left { left: -6px !important; }
    .ribbon-scroll-btn.right { right: -6px !important; }

    .genre-sliding-indicator {
      position: absolute !important;
      inset: 0 !important;
      border-radius: 99px !important;
      z-index: 1 !important;
      pointer-events: none !important;
    }

    .premium-genre-tab {
      position: relative !important;
      flex-shrink: 0 !important;
      display: flex !important;
      align-items: center !important;
      gap: 7px !important;
      padding: 7px 15px !important;
      border-radius: 99px !important;
      background: transparent !important;
      border: none !important;
      color: ${colors.inkMuted} !important;
      font-family: ${fonts.primary} !important;
      font-size: 0.77rem !important;
      font-weight: 600 !important;
      cursor: pointer !important;
      z-index: 2 !important;
      transition: color 220ms ease, transform 150ms ease !important;
      user-select: none !important;
      outline: none !important;
    }

    .premium-genre-tab.primary-tab {
      font-weight: 700 !important;
    }

    .premium-genre-tab svg {
      color: ${colors.inkLight} !important;
      transition: color 220ms ease !important;
    }

    .premium-genre-tab:hover {
      color: ${colors.ink} !important;
    }
    .premium-genre-tab:hover svg {
      color: ${colors.inkMuted} !important;
    }

    .premium-genre-tab.active {
      color: #ffffff !important;
    }
    .premium-genre-tab.active svg {
      color: #ffffff !important;
      filter: drop-shadow(0 0 3px rgba(255, 255, 255, 0.4)) !important;
    }

    /* Vertical Glass Separator */
    .ribbon-glass-divider {
      width: 1px;
      height: 18px;
      background: ${isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.10)'};
      margin: 0 4px;
      flex-shrink: 0;
    }

    /* Grid view toggle button */
    .category-grid-toggle-btn {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'};
      border: 1px solid ${colors.rule};
      color: ${colors.inkMuted};
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
      transition: all 0.22s var(--ease-spring);
    }
    .category-grid-toggle-btn:hover {
      color: ${colors.ink};
      background: ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)'};
      transform: scale(1.06);
    }

    /* Category Drawer Sheet Overlay */
    .category-drawer-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.65);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      z-index: 999;
      display: flex;
      align-items: flex-end;
    }

    .category-drawer-sheet {
      width: 100%;
      background: ${isDark ? 'linear-gradient(135deg, #1f1a18 0%, #292421 100%)' : 'linear-gradient(135deg, #fdfbf9 0%, #f5f2eb 100%)'};
      border-top: 1px solid ${colors.rule};
      border-radius: 24px 24px 0 0;
      padding: 20px 24px 36px 24px;
      max-height: 82dvh;
      overflow-y: auto;
      box-shadow: 0 -12px 36px rgba(0,0,0,0.35);
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .category-drawer-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
      gap: 10px;
    }

    .category-drawer-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 16px 10px;
      border-radius: 16px;
      background: ${isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)'};
      border: 1px solid ${colors.rule};
      cursor: pointer;
      transition: all 0.22s var(--ease-spring);
    }
    .category-drawer-card.active {
      background: var(--card-active-glow) !important;
      border-color: var(--card-active-color) !important;
    }
  `

  const renderTab = (item) => {
    if (item.condition === false) return null
    const Icon = item.icon
    const active = activeCategory === item.id
    const animVariants = iconVariants[item.id] || { active: {}, inactive: {} }

    return (
      <button
        key={item.id}
        className={`premium-genre-tab ${item.primary ? 'primary-tab' : ''} ${active ? 'active' : ''}`}
        onClick={() => {
          if (item.path) {
            window.location.hash = item.path
          } else {
            handleCategoryClick(item.id)
          }
        }}
        onMouseEnter={() => setHoveredId(item.id)}
        onMouseLeave={() => setHoveredId(null)}
      >
        {active && (
          <motion.div
            layoutId="activeCategoryIndicator"
            className="genre-sliding-indicator"
            style={{
              background: item.color,
              backgroundImage: 'linear-gradient(135deg, rgba(255, 255, 255, 0.25) 0%, rgba(0, 0, 0, 0.15) 100%)',
              boxShadow: `0 4px 14px ${item.color}45, inset 0 1px 0 rgba(255, 255, 255, 0.22)`
            }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          />
        )}
        <motion.div
          animate={active ? 'active' : 'inactive'}
          variants={animVariants}
          style={{ display: 'flex', alignItems: 'center', zIndex: 2 }}
        >
          <Icon size={14} />
        </motion.div>
        <span style={{ zIndex: 2 }}>{item.label}</span>
      </button>
    )
  }

  return (
    <>
      <style>{RIBBON_STYLES}</style>
      <div className="category-nav-outer-wrapper" style={style}>
        {showLeftArrow && !isMobile && (
          <button
            className="ribbon-scroll-btn left"
            onClick={() => scroll('left')}
            aria-label="Scroll left"
          >
            <ChevronLeft size={15} />
          </button>
        )}

        <nav ref={containerRef} className="category-nav-ribbon" aria-label="Music category navigation">
          {/* Primary Main Views */}
          {primaryItems.map(renderTab)}

          {/* Vertical Glass Separator Divider */}
          <div className="ribbon-glass-divider" />

          {/* Secondary Genre & Mood Filters */}
          {secondaryItems.map(renderTab)}
        </nav>

        {showRightArrow && !isMobile && (
          <button
            className="ribbon-scroll-btn right"
            onClick={() => scroll('right')}
            aria-label="Scroll right"
          >
            <ChevronRight size={15} />
          </button>
        )}
      </div>
    </>
  )
}
