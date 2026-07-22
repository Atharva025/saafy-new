import React, { useState, useRef, useEffect } from 'react'
import { useTheme } from '@/context/ThemeContext'

export default function Tooltip({ children, text, delay = 300 }) {
    const { colors, fonts, isDark } = useTheme()
    const [isVisible, setIsVisible] = useState(false)
    const [position, setPosition] = useState({ top: 0, left: 0, placement: 'top' })
    const timeoutRef = useRef(null)
    const childRef = useRef(null)
    const tooltipRef = useRef(null)

    const updatePosition = () => {
        if (childRef.current && tooltipRef.current) {
            const rect = childRef.current.getBoundingClientRect()
            const tooltipRect = tooltipRef.current.getBoundingClientRect()
            const scrollY = window.scrollY || window.pageYOffset
            const scrollX = window.scrollX || window.pageXOffset

            const spaceAbove = rect.top
            const spaceBelow = window.innerHeight - rect.bottom
            const tooltipHeight = tooltipRect.height || 40 // fallback height

            let top, left, placement

            // Determine if tooltip should be above or below
            if (spaceAbove >= tooltipHeight + 12 || spaceAbove > spaceBelow) {
                // Show above
                placement = 'top'
                top = rect.top + scrollY - tooltipHeight - 8
            } else {
                // Show below
                placement = 'bottom'
                top = rect.bottom + scrollY + 8
            }

            // Center horizontally relative to the container
            left = rect.left + scrollX + (rect.width / 2) - (tooltipRect.width / 2)

            // Keep tooltip within viewport horizontally
            const maxLeft = window.innerWidth - tooltipRect.width - 16 + scrollX
            const minLeft = 16 + scrollX
            left = Math.max(minLeft, Math.min(left, maxLeft))

            setPosition({ top, left, placement })
        }
    }

    const handleMouseEnter = (e) => {
        const targetEl = e.currentTarget
        
        // Detect horizontal overflow (meaning CSS text-overflow: ellipsis "..." is active)
        const isOverflowing = targetEl.scrollWidth > targetEl.clientWidth + 0.5
        
        if (!isOverflowing) {
            return // Only show tooltip if text is truncated
        }

        timeoutRef.current = setTimeout(() => {
            setIsVisible(true)
        }, delay)
    }

    const handleMouseLeave = () => {
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current)
        }
        setIsVisible(false)
    }

    // Update position when tooltip becomes visible or on scroll
    useEffect(() => {
        if (isVisible) {
            updatePosition()

            const handleScroll = () => {
                if (isVisible) {
                    updatePosition()
                }
            }

            window.addEventListener('scroll', handleScroll, true)
            window.addEventListener('resize', handleScroll)

            return () => {
                window.removeEventListener('scroll', handleScroll, true)
                window.removeEventListener('resize', handleScroll)
            }
        }
    }, [isVisible])

    useEffect(() => {
        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current)
            }
        }
    }, [])

    const setRef = (node) => {
        childRef.current = node
        if (children) {
            if (typeof children.ref === 'function') {
                children.ref(node)
            } else if (children.ref && typeof children.ref === 'object') {
                children.ref.current = node
            }
        }
    }

    // Clone element to intercept mouse events directly on the target element
    const clonedChild = React.isValidElement(children)
        ? React.cloneElement(React.Children.only(children), {
            ref: setRef,
            onMouseEnter: (e) => {
                if (children.props.onMouseEnter) children.props.onMouseEnter(e)
                handleMouseEnter(e)
            },
            onMouseLeave: (e) => {
                if (children.props.onMouseLeave) children.props.onMouseLeave(e)
                handleMouseLeave(e)
            }
        })
        : children

    return (
        <>
            {clonedChild}

            {isVisible && (
                <div
                    ref={tooltipRef}
                    style={{
                        position: 'absolute',
                        top: `${position.top}px`,
                        left: `${position.left}px`,
                        zIndex: 999999,
                        background: isDark
                            ? 'rgba(20, 17, 15, 0.96)'
                            : 'rgba(255, 253, 250, 0.97)',
                        color: colors.ink,
                        padding: '7px 12px',
                        borderRadius: '10px',
                        fontFamily: fonts.primary,
                        fontSize: '0.74rem',
                        fontWeight: 500,
                        lineHeight: '1.45',
                        maxWidth: '320px',
                        border: isDark
                            ? '1px solid rgba(255,255,255,0.12)'
                            : '1px solid rgba(255,255,255,0.85)',
                        boxShadow: isDark
                            ? '0 12px 32px rgba(0,0,0,0.65), 0 3px 10px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.12)'
                            : '0 10px 28px rgba(26,22,20,0.18), 0 2px 8px rgba(26,22,20,0.10), inset 0 1px 0 #ffffff',
                        backdropFilter: 'blur(20px) saturate(180%)',
                        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
                        pointerEvents: 'none',
                        whiteSpace: 'nowrap',
                        animation: 'tooltipIn 140ms cubic-bezier(0.16,1,0.3,1) both',
                        transformOrigin: position.placement === 'top' ? 'center bottom' : 'center top',
                        letterSpacing: '0.01em',
                    }}
                >
                    {text}
                </div>
            )}

            <style>{`
                @keyframes tooltipIn {
                    from {
                        opacity: 0;
                        transform: scale(0.94) translateY(${position.placement === 'top' ? '4px' : '-4px'});
                    }
                    to {
                        opacity: 1;
                        transform: scale(1) translateY(0);
                    }
                }
            `}</style>
        </>
    )
}

