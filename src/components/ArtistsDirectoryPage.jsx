/* eslint-disable no-unused-vars */
import { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTheme } from '@/context/ThemeContext'
import { usePlayer } from '@/context/PlayerContext'
import { searchArtists, getArtistSongs } from '@/lib/api'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, X, Mic2, ArrowLeft, Users, TrendingUp, Music,
  Globe, Radio, Headphones, ChevronRight, Sparkles, Play,
  CheckCircle2, Volume2, History, Heart, Disc, Flame
} from 'lucide-react'

// ── Seed Queries for initial population ────────────────────────────────────
const SEED_QUERIES = [
  { q: 'Arijit Singh',        category: 'Bollywood Icons' },
  { q: 'A.R. Rahman',         category: 'Bollywood Icons' },
  { q: 'Pritam',              category: 'Bollywood Icons' },
  { q: 'Atif Aslam',          category: 'Bollywood Icons' },
  { q: 'Jubin Nautiyal',      category: 'Bollywood Icons' },
  { q: 'Shreya Ghoshal',      category: 'Bollywood Icons' },
  { q: 'Anirudh Ravichander', category: 'Bollywood Icons' },
  { q: 'KK',                  category: 'Bollywood Icons' },
  { q: 'Dua Lipa',            category: 'Pop & International' },
  { q: 'The Weeknd',          category: 'Pop & International' },
  { q: 'Ed Sheeran',          category: 'Pop & International' },
  { q: 'Taylor Swift',        category: 'Pop & International' },
  { q: 'Post Malone',         category: 'Pop & International' },
  { q: 'AP Dhillon',          category: 'Punjabi Wave' },
  { q: 'Sidhu Moosewala',     category: 'Punjabi Wave' },
  { q: 'Diljit Dosanjh',      category: 'Punjabi Wave' },
  { q: 'Karan Aujla',         category: 'Punjabi Wave' },
  { q: 'Neha Kakkar',         category: 'Punjabi Wave' },
  { q: 'Rahat Fateh Ali Khan', category: 'Sufi & Classical' },
  { q: 'Hariharan',           category: 'Sufi & Classical' },
  { q: 'Nusrat Fateh Ali Khan',category: 'Sufi & Classical' },
  { q: 'Badshah',             category: 'Hip-Hop' },
  { q: 'DIVINE',              category: 'Hip-Hop' },
  { q: 'KRSNA',               category: 'Hip-Hop' },
]

const MORE_SEED_QUERIES = [
  { q: 'Armaan Malik',        category: 'Bollywood Icons' },
  { q: 'Sonu Nigam',          category: 'Bollywood Icons' },
  { q: 'Udit Narayan',        category: 'Bollywood Icons' },
  { q: 'Sunidhi Chauhan',     category: 'Bollywood Icons' },
  { q: 'Mohit Chauhan',       category: 'Bollywood Icons' },
  { q: 'Billie Eilish',       category: 'Pop & International' },
  { q: 'Bruno Mars',          category: 'Pop & International' },
  { q: 'Coldplay',            category: 'Pop & International' },
  { q: 'Guru Randhawa',       category: 'Punjabi Wave' },
  { q: 'Hardy Sandhu',        category: 'Punjabi Wave' },
  { q: 'Raftaar',             category: 'Hip-Hop' },
  { q: 'MC Stan',             category: 'Hip-Hop' },
]

const CATEGORIES = [
  { id: 'all',                  label: 'All Artists',           icon: <Users size={13} /> },
  { id: 'Bollywood Icons',      label: 'Bollywood Icons',       icon: <Music size={13} /> },
  { id: 'Pop & International',  label: 'Pop & International',   icon: <Globe size={13} /> },
  { id: 'Punjabi Wave',         label: 'Punjabi Wave',          icon: <Radio size={13} /> },
  { id: 'Sufi & Classical',     label: 'Sufi & Classical',      icon: <Headphones size={13} /> },
  { id: 'Hip-Hop',              label: 'Hip-Hop',               icon: <Flame size={13} /> },
]

// ── Artist Card Component ──────────────────────────────────────────────────
function ArtistCard({ artist, colors, fonts, isDark, accent, onNavigate, onPlayArtist, isCurrentArtist, isPlaying }) {
  const [hovered, setHovered] = useState(false)
  const [imgLoaded, setImgLoaded] = useState(false)

  const image = artist.image?.[2]?.link || artist.image?.[2]?.url ||
    artist.image?.[1]?.link || artist.image?.[1]?.url ||
    artist.image?.[0]?.link || artist.image?.[0]?.url || ''

  const followers = artist.followerCount
    ? artist.followerCount >= 1000000
      ? `${(artist.followerCount / 1000000).toFixed(1)}M`
      : artist.followerCount >= 1000
        ? `${Math.round(artist.followerCount / 1000)}K`
        : artist.followerCount.toString()
    : null

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -6 }}
      transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      onClick={() => onNavigate(artist.id)}
      style={{
        cursor: 'pointer',
        borderRadius: 20,
        padding: '22px 16px 18px',
        background: isDark
          ? hovered ? 'rgba(42, 37, 34, 0.95)' : 'rgba(32, 28, 26, 0.82)'
          : hovered ? '#ffffff' : 'rgba(255, 255, 255, 0.88)',
        border: `1px solid ${hovered
          ? isDark ? `${accent}55` : `${accent}35`
          : isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.06)'}`,
        backdropFilter: 'blur(20px) saturate(160%)',
        WebkitBackdropFilter: 'blur(20px) saturate(160%)',
        boxShadow: hovered
          ? isDark
            ? `0 20px 48px rgba(0,0,0,0.5), 0 0 0 1px ${accent}33, inset 0 1px 0 rgba(255,255,255,0.08)`
            : `0 18px 44px rgba(26,22,20,0.12), 0 0 0 1px ${accent}22`
          : isDark
            ? '0 4px 18px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.04)'
            : '0 4px 16px rgba(26,22,20,0.05), inset 0 1px 0 rgba(255,255,255,0.9)',
        transition: 'all 0.26s cubic-bezier(0.16, 1, 0.3, 1)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Ambient hover aura */}
      {hovered && (
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, height: '60%',
          background: `radial-gradient(ellipse at 50% 0%, ${accent}${isDark ? '26' : '16'} 0%, transparent 70%)`,
          pointerEvents: 'none',
        }} />
      )}

      {/* Avatar Container with Clean 2.5px Rim Border */}
      <div style={{
        position: 'relative',
        width: 96, height: 96,
        borderRadius: '50%',
        marginBottom: 14,
        flexShrink: 0,
      }}>
        {/* Solid rim border */}
        <div style={{
          position: 'absolute', inset: -2.5, borderRadius: '50%',
          border: `2.5px solid ${isCurrentArtist
            ? accent
            : hovered
              ? accent
              : isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.1)'}`,
          boxShadow: hovered || isCurrentArtist ? `0 0 16px ${accent}44` : 'none',
          transition: 'all 0.25s ease',
          pointerEvents: 'none',
        }} />

        <div style={{
          width: '100%', height: '100%', borderRadius: '50%',
          background: isDark ? colors.paperDarker : colors.paperDark,
          overflow: 'hidden',
        }}>
          {image ? (
            <img
              src={image} alt={artist.name} loading="lazy"
              onLoad={() => setImgLoaded(true)}
              style={{
                width: '100%', height: '100%', objectFit: 'cover', display: 'block',
                opacity: imgLoaded ? 1 : 0,
                transform: hovered ? 'scale(1.08)' : 'scale(1)',
                transition: 'transform 0.35s ease, opacity 0.35s ease',
              }}
            />
          ) : (
            <div style={{
              width: '100%', height: '100%', display: 'flex', alignItems: 'center',
              justifyContent: 'center', background: `${accent}18`,
            }}>
              <Mic2 size={30} color={accent} strokeWidth={1.5} />
            </div>
          )}
        </div>

        {/* Verified Badge overlay on bottom-right of avatar */}
        <div style={{
          position: 'absolute', bottom: 1, right: 1,
          width: 22, height: 22, borderRadius: '50%',
          background: isDark ? '#14100e' : '#ffffff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
          zIndex: 4,
        }}>
          <CheckCircle2 size={16} color={accent} fill={accent} />
        </div>

        {/* Play Overlay Button */}
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: hovered ? 1 : 0, scale: hovered ? 1 : 0.8 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => { e.stopPropagation(); onPlayArtist(artist) }}
          title={`Play top tracks by ${artist.name}`}
          style={{
            position: 'absolute', top: '50%', left: '50%',
            transform: 'translate(-50%, -50%)',
            width: 40, height: 40, borderRadius: '50%',
            background: accent, border: 'none',
            color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', boxShadow: `0 6px 20px ${accent}77`,
            zIndex: 10,
          }}
          whileHover={{ scale: 1.12 }} whileTap={{ scale: 0.95 }}
        >
          {isCurrentArtist && isPlaying ? (
            <Volume2 size={18} />
          ) : (
            <Play size={17} fill="#fff" style={{ marginLeft: 2 }} />
          )}
        </motion.button>
      </div>

      {/* Artist Name — clean Sora typography with text-overflow ellipsis */}
      <div style={{
        width: '100%',
        fontFamily: fonts.primary,
        fontWeight: 700,
        fontSize: '0.94rem',
        color: hovered || isCurrentArtist ? accent : colors.ink,
        letterSpacing: '-0.01em',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        lineHeight: 1.3,
        marginBottom: 4,
        transition: 'color 0.2s',
      }} title={artist.name}>
        {artist.name}
      </div>

      {/* Category & Followers */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, width: '100%' }}>
        {artist.category && (
          <div style={{
            fontFamily: fonts.mono, fontSize: '0.67rem', fontWeight: 600,
            color: hovered ? accent : colors.inkMuted,
            textTransform: 'uppercase', letterSpacing: '0.06em',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            maxWidth: '100%', transition: 'color 0.2s',
          }}>
            {artist.category}
          </div>
        )}
        {followers && (
          <div style={{
            fontFamily: fonts.mono, fontSize: '0.71rem', color: colors.inkLight,
            display: 'flex', alignItems: 'center', gap: 4,
          }}>
            <Users size={11} />
            {followers} followers
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div style={{
        marginTop: 12,
        display: 'flex', alignItems: 'center', gap: 3,
        fontFamily: fonts.primary, fontSize: '0.73rem', fontWeight: 700,
        color: hovered ? accent : colors.inkMuted,
        transition: 'color 0.2s, transform 0.2s',
        transform: hovered ? 'translateX(2px)' : 'none',
      }}>
        Discography <ChevronRight size={13} />
      </div>
    </motion.div>
  )
}

// ── Main Component ─────────────────────────────────────────────────────────
export default function ArtistsDirectoryPage() {
  const navigate = useNavigate()
  const { colors, fonts, isDark } = useTheme()
  const { currentSong, isPlaying, playSong, clearQueue, addToQueue, listeningHistory, likedSongs } = usePlayer()
  const accent = colors.accent

  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('all')
  const [searchResults, setSearchResults] = useState([])
  const [seedArtists, setSeedArtists] = useState([])
  const [userArtists, setUserArtists] = useState([])
  const [loadingSeed, setLoadingSeed] = useState(true)
  const [loadingSearch, setLoadingSearch] = useState(false)
  const [noResults, setNoResults] = useState(false)
  const [pageCount, setPageCount] = useState(1)
  const [loadingMore, setLoadingMore] = useState(false)

  const searchRef = useRef(null)
  const debounceRef = useRef(null)

  // ── Extract dynamic user artists from listening history & favorites ──
  useEffect(() => {
    const extractedNames = new Set()
    const resultList = []

    if (currentSong?.primaryArtists) {
      currentSong.primaryArtists.split(',').forEach(n => {
        const trimmed = n.trim()
        if (trimmed && !extractedNames.has(trimmed)) {
          extractedNames.add(trimmed)
          resultList.push({ name: trimmed, isUserActive: true })
        }
      })
    }

    if (Array.isArray(listeningHistory)) {
      listeningHistory.forEach(s => {
        if (s?.primaryArtists) {
          s.primaryArtists.split(',').forEach(n => {
            const trimmed = n.trim()
            if (trimmed && !extractedNames.has(trimmed)) {
              extractedNames.add(trimmed)
              resultList.push({ name: trimmed, isUserActive: true })
            }
          })
        }
      })
    }

    if (Array.isArray(likedSongs)) {
      likedSongs.forEach(s => {
        if (s?.primaryArtists) {
          s.primaryArtists.split(',').forEach(n => {
            const trimmed = n.trim()
            if (trimmed && !extractedNames.has(trimmed)) {
              extractedNames.add(trimmed)
              resultList.push({ name: trimmed, isUserActive: true })
            }
          })
        }
      })
    }

    if (resultList.length > 0) {
      (async () => {
        const topUserQueries = resultList.slice(0, 8)
        const fetchedUser = await Promise.allSettled(
          topUserQueries.map(u => searchArtists(u.name, 0, 3))
        )
        const userArtistCards = []
        const seenIds = new Set()

        fetchedUser.forEach(r => {
          if (r.status === 'fulfilled' && r.value?.data?.results) {
            const first = r.value.data.results[0]
            if (first && !seenIds.has(first.id)) {
              seenIds.add(first.id)
              userArtistCards.push({ ...first, category: 'Your Played Artist' })
            }
          }
        })

        setUserArtists(userArtistCards)
      })()
    }
  }, [listeningHistory, likedSongs, currentSong])

  // ── Load seed artists ──
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoadingSeed(true)
      const results = await Promise.allSettled(
        SEED_QUERIES.map(({ q }) => searchArtists(q, 0, 4))
      )
      if (cancelled) return
      const seen = new Set()
      const all = []
      results.forEach((r, idx) => {
        if (r.status === 'fulfilled' && r.value?.data?.results) {
          const first = r.value.data.results[0]
          if (first && !seen.has(first.id)) {
            seen.add(first.id)
            all.push({ ...first, category: SEED_QUERIES[idx].category })
          }
        }
      })
      setSeedArtists(all)
      setLoadingSeed(false)
    })()
    return () => { cancelled = true }
  }, [])

  // ── Load More dynamic artists ──
  const handleLoadMore = async () => {
    setLoadingMore(true)
    const results = await Promise.allSettled(
      MORE_SEED_QUERIES.map(({ q }) => searchArtists(q, 0, 4))
    )
    const seen = new Set(seedArtists.map(a => a.id))
    const extra = []
    results.forEach((r, idx) => {
      if (r.status === 'fulfilled' && r.value?.data?.results) {
        const first = r.value.data.results[0]
        if (first && !seen.has(first.id)) {
          seen.add(first.id)
          extra.push({ ...first, category: MORE_SEED_QUERIES[idx].category })
        }
      }
    })
    setSeedArtists(prev => [...prev, ...extra])
    setPageCount(2)
    setLoadingMore(false)
  }

  // ── Live Search ──
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (!query.trim()) { setSearchResults([]); setNoResults(false); return }
    debounceRef.current = setTimeout(async () => {
      setLoadingSearch(true); setNoResults(false)
      const res = await searchArtists(query.trim(), 0, 30)
      setLoadingSearch(false)
      if (res.data?.results?.length) {
        setSearchResults(res.data.results.map(a => ({ ...a, category: guessCategory(a.name) })))
        setNoResults(false)
      } else {
        setSearchResults([]); setNoResults(true)
      }
    }, 380)
    return () => clearTimeout(debounceRef.current)
  }, [query])

  const guessCategory = (name) => {
    const n = name.toLowerCase()
    if (['arijit', 'rahman', 'pritam', 'shreya', 'jubin', 'atif', 'udit', 'sonu', 'kumar', 'anirudh', 'kk'].some(k => n.includes(k)))
      return 'Bollywood Icons'
    if (['dua', 'weeknd', 'taylor', 'ed sheeran', 'post malone', 'ariana', 'billie', 'coldplay', 'bruno'].some(k => n.includes(k)))
      return 'Pop & International'
    if (['ap dhillon', 'sidhu', 'diljit', 'neha', 'guru', 'hardy', 'karan'].some(k => n.includes(k)))
      return 'Punjabi Wave'
    if (['rahat', 'hariharan', 'ghulam', 'nusrat'].some(k => n.includes(k)))
      return 'Sufi & Classical'
    if (['divine', 'emiway', 'stan', 'raftaar', 'krsna', 'badshah'].some(k => n.includes(k)))
      return 'Hip-Hop'
    return null
  }

  const handlePlayArtist = async (artist) => {
    try {
      const res = await getArtistSongs(artist.id, 0, 'popularity', 'desc')
      const tracks = res.data?.results || res.data?.songs || []
      if (tracks.length > 0) {
        playSong(tracks[0])
        clearQueue()
        tracks.slice(1).forEach(t => addToQueue(t))
      }
    } catch (e) {
      console.error('Failed to play artist songs:', e)
    }
  }

  // Combine user artists + seed artists for display
  const combinedAllArtists = useMemo(() => {
    const seen = new Set()
    const result = []
    userArtists.forEach(a => {
      if (!seen.has(a.id)) { seen.add(a.id); result.push(a) }
    })
    seedArtists.forEach(a => {
      if (!seen.has(a.id)) { seen.add(a.id); result.push(a) }
    })
    return result
  }, [userArtists, seedArtists])

  const displayArtists = query.trim() ? searchResults : combinedAllArtists
  const filtered = activeCategory === 'all'
    ? displayArtists
    : displayArtists.filter(a => a.category === activeCategory)

  const STYLES = `
    @keyframes adp-spin { to { transform: translateY(-50%) rotate(360deg); } }
    @keyframes adp-shimmer { 0% { background-position: -400px 0; } 100% { background-position: 400px 0; } }

    .adp-page {
      min-height: 100vh;
      background: ${isDark ? '#0e0c0b' : '#f8f5f0'};
      padding-bottom: 120px;
    }

    /* ── Hero Banner ── */
    .adp-hero {
      position: relative;
      overflow: hidden;
      padding: 72px 40px 38px;
      background: ${isDark
        ? 'linear-gradient(135deg, #181412 0%, #0e0c0b 60%, #1a120a 100%)'
        : 'linear-gradient(135deg, #f6f2e9 0%, #efe8da 50%, #f5f0e6 100%)'};
      border-bottom: 1px solid ${isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)'};
      box-shadow: ${isDark ? '0 10px 30px rgba(0,0,0,0.35)' : '0 10px 30px rgba(26,22,20,0.04)'};
    }
    @media (max-width: 680px) { .adp-hero { padding: 64px 20px 28px; } }

    .adp-hero-glow {
      position: absolute; inset: 0; pointer-events: none;
      background: radial-gradient(circle at 30% 30%, ${accent}${isDark ? '24' : '18'} 0%, transparent 60%);
    }

    .adp-hero-inner {
      position: relative; z-index: 2;
      max-width: 1400px; margin: 0 auto;
      display: flex; flex-direction: column; gap: 14px;
    }

    .adp-back {
      display: inline-flex; align-items: center; gap: 7px;
      font-family: ${fonts.primary}; font-size: 0.78rem; font-weight: 700;
      color: ${isDark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.65)'};
      background: ${isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.85)'};
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)'};
      padding: 7px 16px; border-radius: 20px; cursor: pointer;
      width: fit-content; transition: all 0.18s; box-shadow: ${isDark ? 'none' : '0 2px 8px rgba(0,0,0,0.04)'};
    }
    .adp-back:hover { color: ${colors.ink}; background: ${isDark ? 'rgba(255,255,255,0.12)' : '#ffffff'}; transform: translateX(-2px); }

    .adp-eyebrow {
      display: inline-flex; align-items: center; gap: 7px;
      font-family: ${fonts.primary}; font-size: 0.68rem; font-weight: 800;
      text-transform: uppercase; letter-spacing: 0.12em; color: ${accent};
      background: ${accent}18; border: 1px solid ${accent}33;
      padding: 5px 14px; border-radius: 20px; width: fit-content;
    }
    .adp-title {
      font-family: ${fonts.display}; font-weight: 800; color: ${colors.ink};
      letter-spacing: -0.03em; line-height: 1.08; margin: 0;
      font-size: clamp(2.2rem, 5.2vw, 3.5rem);
    }
    .adp-title em {
      font-style: normal;
      background: linear-gradient(135deg, ${colors.ink} 20%, ${accent} 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }
    .adp-sub {
      font-family: ${fonts.primary}; font-size: 0.92rem; color: ${colors.inkMuted};
      margin: 0; max-width: 540px; line-height: 1.55;
    }

    .adp-metrics-row {
      display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 4px;
    }
    .adp-metric-pill {
      display: inline-flex; align-items: center; gap: 6px;
      font-family: ${fonts.mono}; font-size: 0.72rem; font-weight: 700;
      color: ${colors.inkMuted}; background: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'};
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)'};
      padding: 5px 12px; border-radius: 10px;
    }

    /* ── Controls ── */
    .adp-controls {
      max-width: 1400px; margin: 0 auto;
      padding: 28px 40px 0;
      display: flex; flex-direction: column; gap: 18px;
    }
    @media (max-width: 680px) { .adp-controls { padding: 20px 16px 0; } }

    /* Search Bar */
    .adp-search-wrap { position: relative; max-width: 560px; width: 100%; }
    .adp-search-icon {
      position: absolute; left: 16px; top: 50%; transform: translateY(-50%);
      color: ${colors.inkMuted}; pointer-events: none; display: flex; transition: color 0.18s;
    }
    .adp-search-wrap:focus-within .adp-search-icon { color: ${accent}; }
    .adp-search-input {
      width: 100%; height: 50px; padding: 0 46px 0 46px;
      border-radius: 16px; box-sizing: border-box;
      border: 1.5px solid ${isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.08)'};
      background: ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.95)'};
      font-family: ${fonts.primary}; font-size: 0.92rem; font-weight: 500;
      color: ${colors.ink}; outline: none; transition: all 0.18s;
      box-shadow: ${isDark ? '0 4px 20px rgba(0,0,0,0.25)' : '0 4px 16px rgba(26,22,20,0.05)'};
    }
    .adp-search-input:focus {
      border-color: ${accent}; background: ${isDark ? 'rgba(255,255,255,0.07)' : '#fff'};
      box-shadow: 0 0 0 3px ${accent}22, ${isDark ? '0 6px 24px rgba(0,0,0,0.35)' : '0 6px 20px rgba(26,22,20,0.07)'};
    }
    .adp-search-input::placeholder { color: ${colors.inkLight}; }
    .adp-search-clear {
      position: absolute; right: 12px; top: 50%; transform: translateY(-50%);
      background: none; border: none; cursor: pointer; color: ${colors.inkMuted};
      padding: 5px; border-radius: 6px; display: flex; align-items: center; transition: all 0.15s;
    }
    .adp-search-clear:hover { background: ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)'}; color: ${colors.ink}; }
    .adp-search-spinner {
      position: absolute; right: 14px; top: 50%; transform: translateY(-50%);
      width: 16px; height: 16px; border-radius: 50%;
      border: 2px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)'};
      border-top-color: ${accent}; animation: adp-spin 0.7s linear infinite;
    }

    /* Category Pills */
    .adp-filters { display: flex; gap: 8px; flex-wrap: wrap; }
    .adp-pill {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 8px 18px; border-radius: 22px;
      font-family: ${fonts.primary}; font-size: 0.78rem; font-weight: 700;
      cursor: pointer; transition: all 0.18s; border: 1.5px solid transparent; white-space: nowrap;
    }
    .adp-pill.active {
      background: ${accent}; color: #fff; box-shadow: 0 4px 14px ${accent}44;
    }
    .adp-pill.inactive {
      background: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'};
      color: ${colors.inkMuted}; border-color: ${isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)'};
    }
    .adp-pill.inactive:hover {
      background: ${isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.07)'};
      color: ${colors.ink}; border-color: ${isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)'};
    }

    /* ── Grid Wrap ── */
    .adp-grid-wrap { max-width: 1400px; margin: 0 auto; padding: 28px 40px 0; }
    @media (max-width: 680px) { .adp-grid-wrap { padding: 20px 16px 0; } }

    .adp-grid-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
    .adp-grid-title { font-family: ${fonts.display}; font-weight: 800; font-size: 1.2rem; color: ${colors.ink}; letter-spacing: -0.025em; }
    .adp-grid-count {
      font-family: ${fonts.mono}; font-size: 0.7rem; font-weight: 700; color: ${colors.inkLight};
      text-transform: uppercase; letter-spacing: 0.08em;
      background: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'};
      padding: 4px 12px; border-radius: 8px;
    }

    .adp-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(clamp(130px, 18vw, 190px), 1fr));
      gap: clamp(10px, 2.2vw, 20px);
    }

    /* Skeleton */
    .adp-skel-card {
      border-radius: 20px; padding: 22px 16px 18px;
      background: ${isDark ? 'rgba(32,28,26,0.82)' : 'rgba(255,255,255,0.85)'};
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'};
      display: flex; flex-direction: column; align-items: center; gap: 12px;
    }
    .adp-skel-circle {
      width: 96px; height: 96px; border-radius: 50%;
      background: linear-gradient(90deg,
        ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'} 25%,
        ${isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.07)'} 50%,
        ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'} 75%);
      background-size: 400px; animation: adp-shimmer 1.4s ease infinite;
    }
    .adp-skel-line {
      border-radius: 6px;
      background: linear-gradient(90deg,
        ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'} 25%,
        ${isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.07)'} 50%,
        ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'} 75%);
      background-size: 400px; animation: adp-shimmer 1.4s ease infinite;
    }

    /* Empty state */
    .adp-empty {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 64px 24px; text-align: center; gap: 14px;
    }
    .adp-empty-icon {
      width: 72px; height: 72px; border-radius: 20px;
      background: ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.035)'};
      display: flex; align-items: center; justify-content: center; color: ${colors.inkLight};
    }

    /* Load More Button */
    .adp-load-more {
      margin: 36px auto 0; display: flex; align-items: center; justify-content: center; gap: 8px;
      font-family: ${fonts.primary}; font-size: 0.85rem; font-weight: 700;
      color: ${colors.ink}; background: ${isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)'};
      border: 1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)'};
      padding: 12px 28px; border-radius: 14px; cursor: pointer; transition: all 0.18s;
    }
    .adp-load-more:hover { background: ${accent}; color: #fff; border-color: ${accent}; boxShadow: 0 6px 20px ${accent}44; }
  `

  return (
    <div className="adp-page">
      <style>{STYLES}</style>

      {/* ── Hero Banner ── */}
      <div className="adp-hero">
        <div className="adp-hero-glow" />
        <div className="adp-hero-inner">
          <button className="adp-back" onClick={() => navigate('/')}>
            <ArrowLeft size={14} /> Back to Home
          </button>
          <div className="adp-eyebrow">
            <Sparkles size={12} /> Artist Studio Directory
          </div>
          <h1 className="adp-title">
            Beloved <em>Artists.</em>
          </h1>
          <p className="adp-sub">
            Discover iconic discographies from legendary Bollywood composers, global pop stars, Punjabi pioneers, and Sufi masters.
          </p>
          <div className="adp-metrics-row">
            {userArtists.length > 0 && (
              <div className="adp-metric-pill">
                <History size={12} color={accent} /> Personalized for You ({userArtists.length} Artists)
              </div>
            )}
            <div className="adp-metric-pill">
              <Disc size={12} /> 1.2M+ Songs
            </div>
            <div className="adp-metric-pill">
              <Globe size={12} /> 8 Languages
            </div>
          </div>
        </div>
      </div>

      {/* ── Search + Category Filters ── */}
      <div className="adp-controls">
        <div className="adp-search-wrap">
          <div className="adp-search-icon"><Search size={18} /></div>
          <input
            ref={searchRef}
            className="adp-search-input"
            type="text"
            placeholder="Search artists by name…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            autoComplete="off"
            id="adp-search-input"
          />
          {loadingSearch && <div className="adp-search-spinner" />}
          {!loadingSearch && query && (
            <button className="adp-search-clear" onClick={() => { setQuery(''); searchRef.current?.focus() }}>
              <X size={15} />
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div className="adp-filters">
          {CATEGORIES.map(cat => (
            <button
              key={cat.id}
              className={`adp-pill ${activeCategory === cat.id ? 'active' : 'inactive'}`}
              onClick={() => setActiveCategory(cat.id)}
            >
              {cat.icon}
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Artists Grid ── */}
      <div className="adp-grid-wrap">
        <div className="adp-grid-header">
          <div className="adp-grid-title">
            {query.trim()
              ? `Search results for "${query.trim()}"`
              : activeCategory === 'all' ? 'All Beloved Performers'
              : activeCategory}
          </div>
          {!loadingSeed && filtered.length > 0 && (
            <div className="adp-grid-count">{filtered.length} artists</div>
          )}
        </div>

        <AnimatePresence mode="wait">
          {/* Skeleton loading */}
          {(loadingSeed || loadingSearch) && (
            <motion.div key="skeleton" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="adp-grid">
              {Array.from({ length: 18 }).map((_, i) => (
                <div key={i} className="adp-skel-card">
                  <div className="adp-skel-circle" style={{ animationDelay: `${i * 0.05}s` }} />
                  <div className="adp-skel-line" style={{ width: '70%', height: 14 }} />
                  <div className="adp-skel-line" style={{ width: '50%', height: 11 }} />
                </div>
              ))}
            </motion.div>
          )}

          {/* Empty state */}
          {!loadingSeed && !loadingSearch && filtered.length === 0 && (
            <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="adp-empty">
              <div className="adp-empty-icon">
                <Mic2 size={32} strokeWidth={1.3} />
              </div>
              <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '1.12rem', color: colors.ink }}>
                {noResults ? 'No artists found' : 'No artists in this category'}
              </div>
              <div style={{ fontFamily: fonts.primary, fontSize: '0.84rem', color: colors.inkMuted, maxWidth: 320, lineHeight: 1.5 }}>
                {noResults ? `No results for "${query}". Try searching by another artist name.` : 'Try selecting another category filter.'}
              </div>
              {query && (
                <button
                  onClick={() => { setQuery(''); setActiveCategory('all') }}
                  style={{
                    marginTop: 8, padding: '9px 22px', borderRadius: 12, border: 'none',
                    background: accent, color: '#fff', fontFamily: fonts.primary,
                    fontSize: '0.84rem', fontWeight: 700, cursor: 'pointer',
                  }}>
                  Clear Search
                </button>
              )}
            </motion.div>
          )}

          {/* Cards Grid */}
          {!loadingSeed && !loadingSearch && filtered.length > 0 && (
            <motion.div key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="adp-grid grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 md:gap-5 max-w-7xl mx-auto">
                {filtered.map((artist, i) => (
                  <ArtistCard
                    key={artist.id || i}
                    artist={artist}
                    colors={colors} fonts={fonts} isDark={isDark} accent={accent}
                    onNavigate={(id) => navigate(`/artist/${id}`)}
                    onPlayArtist={handlePlayArtist}
                    isCurrentArtist={currentSong?.primaryArtists?.includes(artist.name) || currentSong?.artistId === artist.id}
                    isPlaying={isPlaying}
                  />
                ))}
              </div>

              {/* Dynamic Load More Artists */}
              {!query && pageCount === 1 && (
                <button className="adp-load-more" onClick={handleLoadMore} disabled={loadingMore}>
                  {loadingMore ? 'Loading More Artists…' : 'Discover More Artists'}
                  {!loadingMore && <ChevronRight size={15} />}
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
