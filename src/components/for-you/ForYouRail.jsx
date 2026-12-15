import { useRef, useState, useEffect, useCallback } from 'react'

export default function ForYouRail({ children, isMobile, colors, showProgress = false }) {
  const scrollRef = useRef(null)
  const [scrollPercent, setScrollPercent] = useState(0)
  const [canScroll, setCanScroll] = useState(false)

  const updateScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    setCanScroll(max > 8)
    if (max > 0) setScrollPercent(el.scrollLeft / max)
    else setScrollPercent(0)
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.addEventListener('scroll', updateScroll, { passive: true })
    updateScroll()
    const ro = new ResizeObserver(updateScroll)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', updateScroll)
      ro.disconnect()
    }
  }, [updateScroll, children])

  return (
    <div style={{ position: 'relative' }}>
      <div
        ref={scrollRef}
        className="for-you-rail-track hide-scrollbar"
        style={{
          display: 'flex',
          gap: isMobile ? '12px' : '16px',
          overflowX: 'auto',
          scrollSnapType: 'x proximity',
          paddingBottom: '4px',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {children}
      </div>
      {showProgress && !isMobile && canScroll && (
        <div style={{ height: '2px', width: '80px', margin: '12px auto 0', background: colors.rule, borderRadius: 1 }}>
          <div
            style={{
              height: '100%',
              width: '24px',
              background: colors.inkMuted,
              borderRadius: 1,
              transform: `translateX(${scrollPercent * 56}px)`,
            }}
          />
        </div>
      )}
    </div>
  )
}
