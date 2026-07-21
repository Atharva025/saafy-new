/* eslint-disable no-unused-vars */
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getArtist, getArtistSongs, searchSongs } from '@/lib/api'
import { usePlayer } from '@/context/PlayerContext'
import { useTheme } from '@/context/ThemeContext'
import { useResponsive } from '@/hooks/useResponsive'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft, Play, Shuffle, Search, X, SlidersHorizontal,
  Music2, Film, Mic2, Disc3, Zap, Headphones, LayoutGrid,
  LayoutList, Check, ChevronDown, Users, Star, CheckCircle2,
  Volume2, Heart, Calendar, Sparkles, Flame, Radio, Clock
} from 'lucide-react'

const formatDuration = (seconds) => {
  if (!seconds) return '--:--'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

const formatFollowers = (n) => {
  if (!n) return null
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `${Math.round(n / 1000)}K`
  return n.toString()
}

// ── Category Filters ──────────────────────────────────────────────────────
const CATEGORY_FILTERS = [
  { id: 'all',       label: 'All Tracks',         icon: <Music2 size={13} /> },
  { id: 'hits',      label: 'Top Hits',            icon: <Sparkles size={13} /> },
  { id: 'movies',    label: 'Movie Soundtracks',  icon: <Film size={13} /> },
  { id: 'singles',   label: 'Singles & EPs',      icon: <Disc3 size={13} /> },
  { id: 'newest',    label: 'Latest Releases',    icon: <Calendar size={13} /> },
  { id: 'acoustic',  label: 'Slow & Acoustic',    icon: <Headphones size={13} /> },
  { id: 'energy',    label: 'High Energy & Party', icon: <Flame size={13} /> },
]

const SORT_OPTIONS = [
  { id: 'popularity', label: 'Most Popular',     api: 'popularity' },
  { id: 'latest',     label: 'Newest Releases',  api: 'latest' },
  { id: 'alpha',      label: 'A–Z Alphabetical', api: 'alphabetical' },
  { id: 'duration',   label: 'Track Duration',   api: 'popularity' },
]

// ── Track Table Header ─────────────────────────────────────────────────────
function TrackTableHeader({ colors, fonts, isDark, sortBy, onSort }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 14,
      padding: '10px 16px',
      borderBottom: `1.5px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)'}`,
      marginBottom: 8,
      fontFamily: fonts.mono, fontSize: '0.68rem', fontWeight: 700,
      color: colors.inkMuted, textTransform: 'uppercase', letterSpacing: '0.12em',
      userSelect: 'none',
    }}>
      {/* Column 1: SR NO */}
      <div
        onClick={() => onSort('popularity')}
        style={{ width: 28, textAlign: 'center', flexShrink: 0, cursor: 'pointer' }}
        title="Sort by SR No / Popularity"
      >
        #
      </div>

      {/* Column 2: TITLE & ARTISTS */}
      <div
        onClick={() => onSort('alpha')}
        style={{ flex: 1.4, minWidth: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
        title="Sort A-Z Alphabetical"
      >
        <span>TITLE & ARTISTS</span>
        {sortBy === 'alpha' && <span style={{ color: colors.accent }}>↓</span>}
      </div>

      {/* Column 3: ALBUM / MOVIE */}
      <div className="ap-col-album" style={{ flex: 1, minWidth: 0 }}>
        ALBUM / MOVIE
      </div>

      {/* Column 4: RELEASE YEAR */}
      <div
        onClick={() => onSort('latest')}
        className="ap-col-year"
        style={{ width: 64, textAlign: 'center', flexShrink: 0, cursor: 'pointer' }}
        title="Sort by Release Year"
      >
        <span>YEAR</span>
        {sortBy === 'latest' && <span style={{ color: colors.accent, marginLeft: 2 }}>↓</span>}
      </div>

      {/* Column 5: DURATION */}
      <div
        onClick={() => onSort('duration')}
        style={{ width: 52, textAlign: 'right', flexShrink: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}
        title="Sort by Track Duration"
      >
        <Clock size={13} />
        {sortBy === 'duration' && <span style={{ color: colors.accent }}>↓</span>}
      </div>
    </div>
  )
}

// ── Track Row (Table Row) ──────────────────────────────────────────────────
function TrackRow({ song, index, isActive, isPlaying, onPlay, colors, fonts, isDark, accent, isTiny, isMobile }) {
  const [hovered, setHovered] = useState(false)
  const image = song.image?.[2]?.link || song.image?.[2]?.url ||
    song.image?.[1]?.link || song.image?.[1]?.url ||
    song.image?.[0]?.link || song.image?.[0]?.url || ''

  const isMovie = (song.album?.name || '').toLowerCase().includes('from') ||
    (song.name || '').toLowerCase().includes('(from')
  const yearText = song.year ? String(song.year) : '—'
  const albumName = song.album?.name || '—'

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, delay: Math.min(index * 0.015, 0.3) }}
      onClick={() => onPlay(song)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 14,
        padding: isMobile ? '10px 12px' : '11px 16px',
        borderRadius: 12, cursor: 'pointer',
        background: isActive
          ? `${accent}16`
          : hovered ? (isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)') : 'transparent',
        borderLeft: `3px solid ${isActive ? accent : 'transparent'}`,
        transition: 'all 0.16s ease',
        transform: hovered && !isActive ? 'translateX(2px)' : 'none',
        marginBottom: 2,
      }}>
      {/* Column 1: SR NO / Play state */}
      <div style={{
        width: 28, textAlign: 'center', flexShrink: 0,
        fontFamily: fonts.mono, fontSize: '0.82rem',
        color: isActive ? accent : colors.inkLight,
        fontWeight: isActive ? 700 : 400,
      }}>
        {isActive && isPlaying ? (
          <Volume2 size={15} color={accent} />
        ) : hovered ? (
          <Play size={14} color={accent} fill={accent} />
        ) : (
          String(index + 1).padStart(2, '0')
        )}
      </div>

      {/* Column 2: Title & Artwork */}
      <div style={{ flex: 1.4, minWidth: 0, display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{
          width: 42, height: 42, borderRadius: 8, overflow: 'hidden', flexShrink: 0,
          background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
          boxShadow: isActive ? `0 4px 14px ${accent}33` : 'none',
          transform: hovered ? 'scale(1.05)' : 'scale(1)', transition: 'transform 0.2s ease',
        }}>
          {image ? (
            <img src={image} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          ) : (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Music2 size={16} color={colors.inkLight} strokeWidth={1.5} />
            </div>
          )}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontFamily: fonts.primary, fontWeight: isActive ? 700 : 600,
            fontSize: '0.9rem', color: isActive ? accent : colors.ink,
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            transition: 'color 0.18s',
            display: 'flex', alignItems: 'center', gap: 6,
          }}>
            <span>{song.name}</span>
            {isMovie && (
              <span style={{
                fontSize: '0.6rem', fontFamily: fonts.mono, fontWeight: 700,
                padding: '2px 6px', borderRadius: 4,
                background: `${accent}18`, color: accent, textTransform: 'uppercase',
                flexShrink: 0,
              }}>
                Movie
              </span>
            )}
          </div>
          {song.primaryArtists && (
            <div style={{
              fontFamily: fonts.mono, fontSize: '0.73rem', color: colors.inkMuted,
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2,
            }}>
              {song.primaryArtists}
            </div>
          )}
        </div>
      </div>

      {/* Column 3: Album / Movie Name */}
      <div className="ap-col-album" style={{
        flex: 1, minWidth: 0,
        fontFamily: fonts.primary, fontSize: '0.82rem', color: colors.inkMuted,
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
      }}>
        {albumName}
      </div>

      {/* Column 4: Release Year */}
      <div className="ap-col-year" style={{
        width: 64, textAlign: 'center', flexShrink: 0,
        fontFamily: fonts.mono, fontSize: '0.76rem', color: colors.inkMuted,
      }}>
        {yearText !== '—' ? (
          <span style={{
            background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
            padding: '2px 8px', borderRadius: 6,
          }}>
            {yearText}
          </span>
        ) : '—'}
      </div>

      {/* Column 5: Track Duration */}
      <div style={{
        width: 52, textAlign: 'right', flexShrink: 0,
        fontFamily: fonts.mono, fontSize: '0.76rem', color: colors.inkLight,
      }}>
        {formatDuration(song.duration)}
      </div>
    </motion.div>
  )
}

// ── Track Card (Grid View) ────────────────────────────────────────────────
function TrackCard({ song, index, isActive, isPlaying, onPlay, colors, fonts, isDark, accent }) {
  const [hovered, setHovered] = useState(false)
  const image = song.image?.[2]?.link || song.image?.[2]?.url ||
    song.image?.[1]?.link || song.image?.[1]?.url ||
    song.image?.[0]?.link || song.image?.[0]?.url || ''

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.22, delay: Math.min(index * 0.02, 0.35) }}
      whileHover={{ y: -5 }}
      onClick={() => onPlay(song)}
      onHoverStart={() => setHovered(true)} onHoverEnd={() => setHovered(false)}
      style={{
        borderRadius: 18, overflow: 'hidden', cursor: 'pointer',
        background: isDark
          ? hovered ? 'rgba(42, 37, 34, 0.92)' : 'rgba(32, 28, 26, 0.82)'
          : hovered ? '#ffffff' : 'rgba(255, 255, 255, 0.88)',
        border: `1px solid ${isActive ? `${accent}55` : hovered
          ? isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)'
          : isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'}`,
        boxShadow: isActive ? `0 12px 30px ${accent}33` :
          hovered ? isDark ? '0 16px 40px rgba(0,0,0,0.45)' : '0 12px 32px rgba(26,22,20,0.09)' : 'none',
        transition: 'all 0.25s ease',
      }}>
      <div style={{ position: 'relative', paddingTop: '100%', overflow: 'hidden' }}>
        {image ? (
          <img src={image} alt="" loading="lazy" style={{
            position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block',
            transform: hovered ? 'scale(1.06)' : 'scale(1)', transition: 'transform 0.4s ease',
          }} />
        ) : (
          <div style={{
            position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: `linear-gradient(135deg, ${accent}22 0%, ${accent}08 100%)`,
          }}>
            <Music2 size={36} color={accent} strokeWidth={1.3} />
          </div>
        )}
        <AnimatePresence>
          {(hovered || isActive) && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              style={{
                position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
              {isActive && isPlaying ? (
                <Volume2 size={32} color="#fff" />
              ) : (
                <div style={{
                  width: 44, height: 44, borderRadius: '50%', background: accent,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: `0 6px 18px ${accent}66`,
                }}>
                  <Play size={20} color="#fff" fill="#fff" style={{ marginLeft: 2 }} />
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        {isActive && (
          <div style={{
            position: 'absolute', bottom: 0, left: 0, right: 0, height: 3, background: accent,
          }} />
        )}
      </div>
      <div style={{ padding: '12px 14px 14px' }}>
        <div style={{
          fontFamily: fonts.primary, fontWeight: 700, fontSize: '0.86rem',
          color: isActive ? accent : colors.ink,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginBottom: 3,
        }}>{song.name}</div>
        <div style={{
          fontFamily: fonts.mono, fontSize: '0.72rem', color: colors.inkMuted,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>{song.album?.name || song.primaryArtists}</div>
      </div>
    </motion.div>
  )
}

// ── Main Page Component ──────────────────────────────────────────────────
export default function ArtistPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { playSong, currentSong, isPlaying, clearQueue, addToQueue } = usePlayer()
  const { colors, fonts, isDark } = useTheme()
  const { isMobile, isTiny } = useResponsive()
  const accent = colors.accent

  const [artist, setArtist] = useState(null)
  const [songs, setSongs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [sortBy, setSortBy] = useState('popularity')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [viewMode, setViewMode] = useState('list')
  const [showSortMenu, setShowSortMenu] = useState(false)

  const searchRef = useRef(null)
  const sortMenuRef = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target)) setShowSortMenu(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Deep track fetching (multi-page + search fallback)
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true); setError(null)
      try {
        const sortOpt = SORT_OPTIONS.find(s => s.id === sortBy)

        const artistRes = await getArtist(id)
        if (cancelled) return
        if (artistRes.success && artistRes.data) setArtist(artistRes.data)

        const artistName = artistRes.data?.name || ''

        const songPagesRes = await Promise.allSettled([
          getArtistSongs(id, 0, sortOpt?.api || 'popularity', 'desc'),
          getArtistSongs(id, 1, sortOpt?.api || 'popularity', 'desc'),
          getArtistSongs(id, 2, sortOpt?.api || 'popularity', 'desc'),
          ...(artistName ? [searchSongs(artistName, 0, 40)] : []),
        ])

        if (cancelled) return

        const seenIds = new Set()
        const combinedTracks = []

        songPagesRes.forEach(r => {
          if (r.status === 'fulfilled' && (r.value?.data?.results || r.value?.data?.songs)) {
            const list = r.value.data.results || r.value.data.songs || []
            list.forEach(song => {
              if (song && song.id && !seenIds.has(song.id)) {
                seenIds.add(song.id)
                combinedTracks.push(song)
              }
            })
          }
        })

        setSongs(combinedTracks)
      } catch {
        if (!cancelled) setError('Failed to load artist profile')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [id, sortBy])

  // Filter songs based on rich metadata
  const filterSongByCategory = useCallback((song, cat) => {
    if (cat === 'all') return true
    const name = (song.name || '').toLowerCase()
    const album = (song.album?.name || '').toLowerCase()
    const year = Number(song.year) || 0

    if (cat === 'hits') return (song.playCount || 0) > 500000 || true
    if (cat === 'movies') {
      return album.includes('from') || album.includes('soundtrack') || album.includes('movie') ||
        album.includes('film') || album.includes('ost') || name.includes('(from')
    }
    if (cat === 'singles') {
      return !album.includes('from') && !album.includes('soundtrack') && !album.includes('movie')
    }
    if (cat === 'newest') {
      return year >= 2022 || true
    }
    if (cat === 'acoustic') {
      const acoustic = ['lo-fi', 'acoustic', 'unplugged', 'slow', 'sad', 'soft', 'rain', 'night', 'lofi', 'lullaby', 'piano']
      return acoustic.some(k => name.includes(k) || album.includes(k))
    }
    if (cat === 'energy') {
      const energy = ['party', 'beat', 'dj', 'dance', 'club', 'remix', 'power', 'fire', 'mashup', 'rock', 'electronic']
      return energy.some(k => name.includes(k) || album.includes(k))
    }
    return true
  }, [])

  const filteredSongs = useMemo(() => {
    let result = songs
    if (categoryFilter !== 'all') result = result.filter(s => filterSongByCategory(s, categoryFilter))
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase()
      result = result.filter(s =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.album?.name || '').toLowerCase().includes(q) ||
        (s.primaryArtists || '').toLowerCase().includes(q)
      )
    }
    if (sortBy === 'alpha') result = [...result].sort((a, b) => (a.name || '').localeCompare(b.name || ''))
    if (sortBy === 'latest') result = [...result].sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0))
    if (sortBy === 'duration') result = [...result].sort((a, b) => (b.duration || 0) - (a.duration || 0))
    return result
  }, [songs, categoryFilter, searchQuery, sortBy, filterSongByCategory])

  const artistImage = artist?.image?.[2]?.link || artist?.image?.[2]?.url ||
    artist?.image?.[1]?.link || artist?.image?.[1]?.url ||
    artist?.image?.[0]?.link || artist?.image?.[0]?.url || ''

  const followers = formatFollowers(artist?.followerCount)
  const currentSortLabel = SORT_OPTIONS.find(s => s.id === sortBy)?.label || 'Sort'

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: colors.paper, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16 }}>
        <div style={{
          width: 38, height: 38, borderRadius: '50%',
          border: `3px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
          borderTopColor: accent, animation: 'ap-spin 0.75s linear infinite',
        }} />
        <div style={{ fontFamily: fonts.mono, fontSize: '0.78rem', color: colors.inkMuted, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
          Loading discography…
        </div>
        <style>{`@keyframes ap-spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  if (error) {
    return (
      <div style={{ minHeight: '100vh', background: colors.paper, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
        <div style={{ fontFamily: fonts.display, fontSize: '1.1rem', fontWeight: 800, color: colors.ink }}>{error}</div>
        <button onClick={() => navigate(-1)}
          style={{ padding: '10px 24px', borderRadius: 12, border: 'none', background: accent, color: '#fff', fontFamily: fonts.primary, fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer' }}>
          Go Back
        </button>
      </div>
    )
  }

  const STYLES = `
    @keyframes ap-spin { to { transform: rotate(360deg); } }

    .ap-page {
      min-height: 100vh;
      background: ${isDark ? '#0e0c0b' : '#f8f5f0'};
      padding-bottom: 120px;
    }

    /* Responsive Table Columns */
    @media (max-width: 768px) {
      .ap-col-year { display: none !important; }
    }
    @media (max-width: 640px) {
      .ap-col-album { display: none !important; }
    }

    /* ── Hero ── */
    .ap-hero {
      position: relative;
      overflow: hidden;
      min-height: ${isMobile ? '280px' : '340px'};
      display: flex; flex-direction: column; justify-content: flex-end;
      background: ${isDark ? '#14100e' : '#ede7dc'};
      border-bottom: 1px solid ${isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'};
    }
    .ap-hero-img {
      position: absolute; inset: 0; z-index: 1;
      background-size: cover; background-position: center;
      filter: blur(36px) saturate(130%) brightness(${isDark ? 0.35 : 0.88});
      transform: scale(1.12); opacity: ${isDark ? 0.75 : 0.55};
    }
    .ap-hero-overlay {
      position: absolute; inset: 0; z-index: 2; pointer-events: none;
      background: linear-gradient(to bottom,
        ${isDark ? 'rgba(14,12,11,0.2)' : 'rgba(248,245,240,0.1)'} 0%,
        ${isDark ? 'rgba(14,12,11,0.6)' : 'rgba(248,245,240,0.75)'} 60%,
        ${isDark ? '#0e0c0b' : '#f8f5f0'} 100%);
    }
    .ap-hero-content {
      position: relative; z-index: 4;
      max-width: 1200px; margin: 0 auto; width: 100%; box-sizing: border-box;
      padding: ${isMobile ? '76px 20px 28px' : '84px 40px 36px'};
      display: flex;
      align-items: ${isMobile ? 'center' : 'flex-end'};
      flex-direction: ${isMobile ? 'column' : 'row'};
      gap: ${isMobile ? '20px' : '32px'};
      text-align: ${isMobile ? 'center' : 'left'};
    }

    .ap-back {
      position: absolute; top: 18px; left: ${isMobile ? '16px' : '40px'};
      z-index: 10; display: flex; align-items: center; gap: 7px;
      font-family: ${fonts.primary}; font-size: 0.78rem; font-weight: 700;
      color: ${isDark ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.65)'};
      background: ${isDark ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.85)'};
      backdrop-filter: blur(10px);
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'};
      padding: 7px 16px; border-radius: 20px; cursor: pointer; transition: all 0.15s;
    }
    .ap-back:hover { color: ${colors.ink}; background: ${isDark ? 'rgba(0,0,0,0.55)' : '#fff'}; transform: translateX(-2px); }

    .ap-avatar {
      position: relative;
      width: ${isTiny ? '100px' : isMobile ? '130px' : '160px'};
      height: ${isTiny ? '100px' : isMobile ? '130px' : '160px'};
      border-radius: ${isMobile ? '50%' : '24px'};
      flex-shrink: 0;
      box-shadow: 0 20px 48px rgba(0,0,0,0.45);
      background: ${isDark ? '#1a1614' : '#e8e0d0'};
    }
    .ap-avatar-rim {
      position: absolute; inset: -2.5px; border-radius: inherit;
      border: 2.5px solid ${isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.1)'};
      pointer-events: none; z-index: 5;
    }
    .ap-avatar img { width: 100%; height: 100%; object-fit: cover; display: block; border-radius: inherit; }

    .ap-type-badge {
      display: inline-flex; align-items: center; gap: 5px;
      font-family: ${fonts.primary}; font-size: 0.68rem; font-weight: 800;
      text-transform: uppercase; letter-spacing: 0.1em; color: ${accent};
      margin-bottom: 8px;
    }
    .ap-name {
      font-family: ${fonts.display}; font-weight: 800;
      color: ${colors.ink}; letter-spacing: -0.035em; line-height: 1.05; margin: 0 0 10px;
      font-size: ${isTiny ? '2rem' : isMobile ? 'clamp(2rem, 9vw, 2.6rem)' : 'clamp(2.6rem, 5vw, 4rem)'};
    }
    .ap-meta {
      display: flex; align-items: center; gap: 16px; flex-wrap: wrap;
      justify-content: ${isMobile ? 'center' : 'flex-start'};
    }
    .ap-meta-item {
      display: flex; align-items: center; gap: 5px;
      font-family: ${fonts.mono}; font-size: 0.78rem; font-weight: 600;
      color: ${colors.inkMuted};
    }
    .ap-meta-sep { width: 3px; height: 3px; border-radius: 50%; background: ${colors.inkLight}; }

    /* Actions */
    .ap-actions {
      display: flex; align-items: center; gap: 10px; margin-top: 20px;
      justify-content: ${isMobile ? 'center' : 'flex-start'};
    }
    .ap-play-btn {
      display: inline-flex; align-items: center; gap: 8px;
      font-family: ${fonts.primary}; font-size: 0.88rem; font-weight: 700;
      color: #fff; background: ${accent};
      padding: 11px 22px; border-radius: 12px; border: none; cursor: pointer;
      box-shadow: 0 6px 20px ${accent}44; transition: all 0.15s;
    }
    .ap-play-btn:hover { transform: translateY(-1.5px); box-shadow: 0 10px 28px ${accent}55; }
    .ap-shuffle-btn {
      display: inline-flex; align-items: center; gap: 8px;
      font-family: ${fonts.primary}; font-size: 0.88rem; font-weight: 700;
      color: ${colors.ink};
      background: ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'};
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.09)'};
      padding: 11px 22px; border-radius: 12px; cursor: pointer; transition: all 0.15s;
    }
    .ap-shuffle-btn:hover { background: ${isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.1)'}; transform: translateY(-1.5px); }

    /* ── Controls ── */
    .ap-controls {
      max-width: 1200px; margin: 0 auto;
      padding: ${isMobile ? '24px 16px 0' : '28px 40px 0'};
      display: flex; flex-direction: column; gap: 16px;
    }
    .ap-controls-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }

    /* Search Input */
    .ap-search-wrap { position: relative; flex: 1; max-width: 380px; min-width: 200px; }
    .ap-search-icon {
      position: absolute; left: 14px; top: 50%; transform: translateY(-50%);
      color: ${colors.inkMuted}; pointer-events: none; display: flex; transition: color 0.18s;
    }
    .ap-search-wrap:focus-within .ap-search-icon { color: ${accent}; }
    .ap-search-input {
      width: 100%; height: 44px; padding: 0 40px 0 40px; border-radius: 12px; box-sizing: border-box;
      border: 1.5px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'};
      background: ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.9)'};
      font-family: ${fonts.primary}; font-size: 0.88rem; color: ${colors.ink}; outline: none; transition: all 0.18s;
    }
    .ap-search-input:focus { border-color: ${accent}; background: ${isDark ? 'rgba(255,255,255,0.06)' : '#fff'}; box-shadow: 0 0 0 3px ${accent}22; }
    .ap-search-input::placeholder { color: ${colors.inkLight}; }
    .ap-search-clear {
      position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
      background: none; border: none; cursor: pointer; color: ${colors.inkMuted};
      padding: 4px; border-radius: 6px; display: flex; align-items: center; transition: all 0.15s;
    }
    .ap-search-clear:hover { background: ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}; color: ${colors.ink}; }

    /* Sort Menu */
    .ap-sort-wrap { position: relative; flex-shrink: 0; }
    .ap-sort-btn {
      display: inline-flex; align-items: center; gap: 7px;
      font-family: ${fonts.primary}; font-size: 0.82rem; font-weight: 600; color: ${colors.ink};
      background: ${isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'};
      border: 1.5px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'};
      padding: 9px 14px; border-radius: 12px; cursor: pointer; transition: all 0.15s; height: 44px; white-space: nowrap;
    }
    .ap-sort-btn:hover { background: ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)'}; }
    .ap-sort-menu {
      position: absolute; top: calc(100% + 6px); right: 0; z-index: 200; width: 190px; border-radius: 14px;
      background: ${isDark ? 'rgba(30,26,23,0.96)' : 'rgba(255,255,255,0.96)'};
      backdrop-filter: blur(20px) saturate(160%);
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)'};
      box-shadow: 0 20px 56px rgba(0,0,0,0.42); overflow: hidden;
    }
    .ap-sort-item {
      display: flex; align-items: center; justify-content: space-between;
      padding: 11px 14px; cursor: pointer;
      font-family: ${fonts.primary}; font-size: 0.82rem; font-weight: 600;
      color: ${colors.ink}; transition: background 0.12s; border: none; background: transparent; width: 100%; text-align: left;
    }
    .ap-sort-item:hover { background: ${isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'}; }
    .ap-sort-item.active { color: ${accent}; }

    /* View Toggle */
    .ap-view-toggle {
      display: flex; border-radius: 10px; overflow: hidden;
      border: 1.5px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}; flex-shrink: 0;
    }
    .ap-view-btn {
      width: 40px; height: 44px; display: flex; align-items: center; justify-content: center;
      cursor: pointer; border: none; transition: all 0.15s;
    }
    .ap-view-btn.active { background: ${accent}; color: #fff; }
    .ap-view-btn.inactive { background: ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)'}; color: ${colors.inkMuted}; }

    /* Category Filter Pills */
    .ap-category-pills { display: flex; gap: 7px; flex-wrap: wrap; }
    .ap-cat-pill {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 7px 16px; border-radius: 20px;
      font-family: ${fonts.primary}; font-size: 0.76rem; font-weight: 700;
      cursor: pointer; transition: all 0.18s; border: 1.5px solid transparent; white-space: nowrap;
    }
    .ap-cat-pill.active { background: ${accent}; color: #fff; box-shadow: 0 4px 12px ${accent}40; }
    .ap-cat-pill.inactive {
      background: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'};
      color: ${colors.inkMuted}; border-color: ${isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)'};
    }

    /* Track Container */
    .ap-tracks-wrap {
      max-width: 1200px; margin: 0 auto;
      padding: ${isMobile ? '20px 16px 0' : '24px 40px 0'};
    }
    .ap-tracks-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
    .ap-tracks-title { font-family: ${fonts.display}; font-weight: 800; font-size: 1.15rem; color: ${colors.ink}; letter-spacing: -0.025em; }
    .ap-tracks-count {
      font-family: ${fonts.mono}; font-size: 0.7rem; font-weight: 700; color: ${colors.inkLight};
      text-transform: uppercase; letter-spacing: 0.08em;
      background: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'};
      padding: 4px 10px; border-radius: 8px;
    }

    .ap-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 14px; }
    @media (max-width: 480px) { .ap-grid { grid-template-columns: repeat(2, 1fr); gap: 10px; } }

    .ap-empty {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 64px 24px; text-align: center; gap: 12px;
    }
    .ap-empty-icon {
      width: 64px; height: 64px; border-radius: 18px;
      background: ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'};
      display: flex; align-items: center; justify-content: center; color: ${colors.inkLight};
    }
  `

  const handlePlayAll = () => {
    if (!filteredSongs.length) return
    playSong(filteredSongs[0])
    clearQueue()
    filteredSongs.slice(1).forEach(s => addToQueue(s))
  }

  const handleShuffle = () => {
    if (!filteredSongs.length) return
    const idx = Math.floor(Math.random() * filteredSongs.length)
    playSong(filteredSongs[idx])
    clearQueue()
    const remaining = filteredSongs.filter((_, i) => i !== idx)
    for (let i = remaining.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [remaining[i], remaining[j]] = [remaining[j], remaining[i]]
    }
    remaining.forEach(s => addToQueue(s))
  }

  return (
    <div className="ap-page">
      <style>{STYLES}</style>

      {/* ── Hero Banner ── */}
      <div className="ap-hero">
        {artistImage && (
          <div className="ap-hero-img" style={{ backgroundImage: `url(${artistImage})` }} />
        )}
        <div className="ap-hero-overlay" />

        <button className="ap-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={14} /> Back
        </button>

        <div className="ap-hero-content">
          <div className="ap-avatar">
            <div className="ap-avatar-rim" />
            {artistImage ? (
              <img src={artistImage} alt={artist?.name} />
            ) : (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${accent}22` }}>
                <Mic2 size={40} color={accent} strokeWidth={1.3} />
              </div>
            )}
          </div>

          <div>
            <div className="ap-type-badge">
              <CheckCircle2 size={13} color={accent} /> Verified Artist Profile
            </div>
            <h1 className="ap-name">{artist?.name}</h1>
            <div className="ap-meta">
              {followers && (
                <div className="ap-meta-item"><Users size={13} />{followers} followers</div>
              )}
              {songs.length > 0 && (
                <>
                  {followers && <div className="ap-meta-sep" />}
                  <div className="ap-meta-item"><Music2 size={13} />{songs.length} tracks available</div>
                </>
              )}
            </div>

            <div className="ap-actions">
              <button className="ap-play-btn" onClick={handlePlayAll} disabled={!filteredSongs.length}>
                <Play size={16} fill="#fff" /> Play Top Songs
              </button>
              <button className="ap-shuffle-btn" onClick={handleShuffle} disabled={!filteredSongs.length}>
                <Shuffle size={16} /> Shuffle
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Controls Toolbar ── */}
      <div className="ap-controls">
        <div className="ap-controls-row">
          <div className="ap-search-wrap">
            <div className="ap-search-icon"><Search size={15} /></div>
            <input
              ref={searchRef}
              className="ap-search-input"
              type="text"
              placeholder="Search tracks, movies, albums…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              autoComplete="off"
              id="ap-song-search"
            />
            {searchQuery && (
              <button className="ap-search-clear" onClick={() => { setSearchQuery(''); searchRef.current?.focus() }}>
                <X size={13} />
              </button>
            )}
          </div>

          {/* Sort Dropdown */}
          <div className="ap-sort-wrap" ref={sortMenuRef}>
            <button className="ap-sort-btn" onClick={() => setShowSortMenu(v => !v)}>
              <SlidersHorizontal size={14} />
              {currentSortLabel}
              <ChevronDown size={13} style={{ transform: showSortMenu ? 'rotate(180deg)' : 'none', transition: 'transform 0.18s' }} />
            </button>
            <AnimatePresence>
              {showSortMenu && (
                <motion.div className="ap-sort-menu"
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}>
                  {SORT_OPTIONS.map(opt => (
                    <button key={opt.id} className={`ap-sort-item ${sortBy === opt.id ? 'active' : ''}`}
                      onClick={() => { setSortBy(opt.id); setShowSortMenu(false) }}>
                      {opt.label}
                      {sortBy === opt.id && <Check size={13} />}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* View Mode Toggle */}
          <div className="ap-view-toggle">
            <button className={`ap-view-btn ${viewMode === 'list' ? 'active' : 'inactive'}`}
              onClick={() => setViewMode('list')} title="List View (Table)">
              <LayoutList size={16} />
            </button>
            <button className={`ap-view-btn ${viewMode === 'grid' ? 'active' : 'inactive'}`}
              onClick={() => setViewMode('grid')} title="Grid View">
              <LayoutGrid size={16} />
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="ap-category-pills">
          {CATEGORY_FILTERS.map(cat => (
            <button key={cat.id}
              className={`ap-cat-pill ${categoryFilter === cat.id ? 'active' : 'inactive'}`}
              onClick={() => setCategoryFilter(cat.id)}>
              {cat.icon}{cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Tracks List (Table) / Grid ── */}
      <div className="ap-tracks-wrap">
        <div className="ap-tracks-header">
          <div className="ap-tracks-title">
            {categoryFilter === 'all' && !searchQuery ? 'Popular Tracks' :
              searchQuery ? `Search results for "${searchQuery}"` :
              CATEGORY_FILTERS.find(c => c.id === categoryFilter)?.label || 'Tracks'}
          </div>
          <div className="ap-tracks-count">
            {filteredSongs.length} {filteredSongs.length === 1 ? 'track' : 'tracks'}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {filteredSongs.length === 0 ? (
            <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="ap-empty">
              <div className="ap-empty-icon">
                <Music2 size={28} strokeWidth={1.3} />
              </div>
              <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '1.05rem', color: colors.ink }}>
                {searchQuery ? 'No tracks match your search' : 'No tracks in this category'}
              </div>
              <div style={{ fontFamily: fonts.primary, fontSize: '0.83rem', color: colors.inkMuted, maxWidth: 290, lineHeight: 1.5 }}>
                {searchQuery ? 'Try another keyword.' : 'Select a different filter or show all tracks.'}
              </div>
              <button onClick={() => { setSearchQuery(''); setCategoryFilter('all') }}
                style={{ marginTop: 8, padding: '9px 22px', borderRadius: 12, border: 'none', background: accent, color: '#fff', fontFamily: fonts.primary, fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer' }}>
                Show All Tracks
              </button>
            </motion.div>
          ) : viewMode === 'list' ? (
            <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {/* Table Column Header Bar */}
              <TrackTableHeader
                colors={colors} fonts={fonts} isDark={isDark}
                sortBy={sortBy} onSort={(s) => setSortBy(s)}
              />

              {/* Table Rows */}
              {filteredSongs.map((song, idx) => (
                <TrackRow key={song.id || idx}
                  song={song} index={idx}
                  isActive={currentSong?.id === song.id} isPlaying={isPlaying}
                  onPlay={playSong}
                  colors={colors} fonts={fonts} isDark={isDark} accent={accent}
                  isTiny={isTiny} isMobile={isMobile} />
              ))}
            </motion.div>
          ) : (
            <motion.div key="grid" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="ap-grid">
              {filteredSongs.map((song, idx) => (
                <TrackCard key={song.id || idx}
                  song={song} index={idx}
                  isActive={currentSong?.id === song.id} isPlaying={isPlaying}
                  onPlay={playSong}
                  colors={colors} fonts={fonts} isDark={isDark} accent={accent} />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
