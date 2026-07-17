import { useState, useEffect } from 'react'

/**
 * useResponsive -- single source of truth for breakpoint detection.
 * xs   < 360px   -- tiny phones (iPhone SE 1st gen)
 * sm   360-639px -- most phones
 * md   640-1023px -- tablet portrait
 * lg   1024-1279px -- iPad Pro / 13" laptops
 * xl   1280-1535px -- 1080p desktop
 * 2xl  >= 1536px   -- 1440p / 4K
 */
export function useResponsive() {
    const getWidth = () =>
        typeof window !== 'undefined' ? window.innerWidth : 1280

    const [width, setWidth] = useState(getWidth)

    useEffect(() => {
        let rafId
        const onResize = () => {
            cancelAnimationFrame(rafId)
            rafId = requestAnimationFrame(() => setWidth(window.innerWidth))
        }
        window.addEventListener('resize', onResize, { passive: true })
        return () => {
            window.removeEventListener('resize', onResize)
            cancelAnimationFrame(rafId)
        }
    }, [])

    return {
        width,
        isTiny:    width < 360,
        isMobile:  width < 640,
        isTablet:  width >= 640 && width < 1024,
        isDesktop: width >= 1024,
        isWide:    width >= 1280,
        is2xl:     width >= 1536,
        isCompact: width < 1024,
        below: (bp) => width < bp,
        above: (bp) => width >= bp,
    }
}
