import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Heart } from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'

const ROSE = '#F43F6A'
const ROSE_DIM = 'rgba(244, 63, 106, 0.18)'

// 6 orbital dots that bloom outward and fade — evenly spaced
const ORB_DOTS = Array.from({ length: 8 }).map((_, i) => {
  const angle = (i / 8) * 2 * Math.PI - Math.PI / 2
  const dist = 20
  return {
    id: i,
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    delay: i * 0.018,
  }
})

export default function AnimatedLikeButton({
  song,
  likedSongIds,
  toggleLikeSong,
  size = 20,
  style = {},
  className = '',
}) {
  const { colors, isDark } = useTheme()
  const [burst, setBurst] = useState(false)
  const isLiked = song && likedSongIds ? likedSongIds.has(String(song.id)) : false

  const handleClick = (e) => {
    e.stopPropagation()
    if (!song) return
    if (!isLiked) {
      setBurst(true)
      setTimeout(() => setBurst(false), 650)
    }
    toggleLikeSong?.(song)
  }

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}
    >
      {/* ── Soft Glow Bloom (1 elegant aura ring) ── */}
      <AnimatePresence>
        {burst && (
          <motion.div
            key="bloom"
            initial={{ scale: 0.5, opacity: 0.9 }}
            animate={{ scale: 2.8, opacity: 0 }}
            exit={{}}
            transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
            style={{
              position: 'absolute',
              width: size,
              height: size,
              borderRadius: '50%',
              background: `radial-gradient(circle, ${ROSE}55 0%, transparent 70%)`,
              pointerEvents: 'none',
              zIndex: 1,
            }}
          />
        )}
      </AnimatePresence>

      {/* ── Second outer glow ring for depth ── */}
      <AnimatePresence>
        {burst && (
          <motion.div
            key="bloom2"
            initial={{ scale: 0.8, opacity: 0.5 }}
            animate={{ scale: 4.0, opacity: 0 }}
            exit={{}}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1], delay: 0.04 }}
            style={{
              position: 'absolute',
              width: size,
              height: size,
              borderRadius: '50%',
              background: `radial-gradient(circle, ${ROSE}30 0%, transparent 70%)`,
              pointerEvents: 'none',
              zIndex: 1,
            }}
          />
        )}
      </AnimatePresence>

      {/* ── 6 Orbital Dot Ring ── */}
      <AnimatePresence>
        {burst &&
          ORB_DOTS.map((dot) => (
            <motion.div
              key={dot.id}
              initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
              animate={{ x: dot.x, y: dot.y, opacity: 0, scale: 0.3 }}
              exit={{}}
              transition={{
                duration: 0.48,
                delay: dot.delay,
                ease: [0.22, 1, 0.36, 1],
              }}
              style={{
                position: 'absolute',
                width: 5,
                height: 5,
                borderRadius: '50%',
                background: ROSE,
                pointerEvents: 'none',
                zIndex: 2,
              }}
            />
          ))}
      </AnimatePresence>

      {/* ── Subtle Inner Fill Flash ── */}
      <AnimatePresence>
        {burst && (
          <motion.div
            key="flash"
            initial={{ scale: 0.4, opacity: 0.5 }}
            animate={{ scale: 1.6, opacity: 0 }}
            exit={{}}
            transition={{ duration: 0.32, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              width: size,
              height: size,
              borderRadius: '50%',
              background: ROSE_DIM,
              pointerEvents: 'none',
              zIndex: 1,
            }}
          />
        )}
      </AnimatePresence>

      {/* ── Heart Icon Button ── */}
      <motion.button
        onClick={handleClick}
        animate={
          burst
            ? { scale: [1, 1.32, 0.9, 1.1, 1] }
            : { scale: 1 }
        }
        transition={{
          duration: 0.52,
          ease: [0.22, 1, 0.36, 1],
        }}
        whileHover={{ scale: 1.12 }}
        whileTap={{ scale: 0.85 }}
        style={{
          background: 'transparent',
          border: 'none',
          cursor: song ? 'pointer' : 'default',
          padding: 6,
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          outline: 'none',
          position: 'relative',
          zIndex: 4,
          filter: isLiked
            ? isDark
              ? 'drop-shadow(0 0 8px rgba(244, 63, 106, 0.65))'
              : 'drop-shadow(0 0 5px rgba(244, 63, 106, 0.45))'
            : 'none',
          transition: 'filter 0.25s ease, background 0.2s ease',
        }}
        title={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
      >
        <motion.span
          animate={{
            color: isLiked ? ROSE : colors.inkMuted,
          }}
          transition={{ duration: 0.2 }}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <Heart
            size={size}
            fill={isLiked ? ROSE : 'none'}
            stroke={isLiked ? ROSE : 'currentColor'}
            strokeWidth={isLiked ? 1.5 : 1.8}
          />
        </motion.span>
      </motion.button>
    </div>
  )
}
