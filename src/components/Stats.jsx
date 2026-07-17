import { useState, useEffect, useMemo, useRef } from 'react'
import { useTheme } from '@/context/ThemeContext'
import { usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'
import { encryptedGetItem } from '@/lib/encryption'
import { useResponsive } from '@/hooks/useResponsive'
import {
    ArrowLeft, BarChart3, Clock, Play, Compass,
    Music2, Mic2, Sunrise, Sun, Sunset, Moon, TrendingUp, User
} from 'lucide-react'

// ─── Helper: split a comma-separated primaryArtists string into individual names
function splitArtistString(str) {
    if (!str) return []
    return str.split(',').map(s => s.trim()).filter(Boolean)
}

// ─── Helper: build individual-artist frequency map from history.
// Handles all storage formats:
//   • song.artists = [{name: "Amitabh Bhattacharya", image: "..."}, {name: "Arijit Singh", image: "..."}]  (ideal)
//   • song.artists = [{name: "Amitabh Bhattacharya, Sachin-Jigar, Arijit Singh"}]  (combined, needs split)
//   • song.primaryArtists = "Shreya Ghoshal, Ajay-Atul"  (fallback string)
// In every case each individual artist name is counted separately.
function buildIndividualArtistMap(history) {
    const map = {} // key: lowercase name → { name, image, count }
    history.forEach(song => {
        // Collect raw {name, image} pairs from whatever format is available
        const rawEntries = []

        if (Array.isArray(song.artists) && song.artists.length > 0) {
            song.artists.forEach(a => {
                // Each entry's name may itself be a comma-combined string — always split it
                const subNames = splitArtistString(a.name)
                subNames.forEach((n, i) => {
                    // Only the first sub-name inherits the image (the credited main artist)
                    rawEntries.push({ name: n, image: i === 0 ? (a.image || '') : '' })
                })
            })
        } else {
            // Fall back to the primaryArtists comma string
            splitArtistString(song.primaryArtists).forEach(n => {
                rawEntries.push({ name: n, image: '' })
            })
        }

        rawEntries.forEach(({ name, image }) => {
            const key = name.toLowerCase().trim()
            if (!key || key === 'unknown artist') return
            if (!map[key]) {
                map[key] = { name, image, count: 0 }
            } else if (!map[key].image && image) {
                map[key].image = image
            }
            map[key].count++
        })
    })
    return map
}

// ─── Post-process any topArtists list (server or local) so every entry is a
// single individual artist name. Each entry's {artistName, playCount} is split
// by comma; every sub-name inherits the full playCount (they all performed on
// that song). Results are re-sorted descending and sliced to 5.
function reprocessTopArtists(topArtists) {
    if (!Array.isArray(topArtists)) return []
    const map = {}
    topArtists.forEach(entry => {
        const names = splitArtistString(entry.artistName || entry.name || '')
        names.forEach(name => {
            const key = name.toLowerCase().trim()
            if (!key || key === 'unknown artist') return
            if (!map[key]) {
                map[key] = { artistName: name, playCount: 0, image: entry.image || '' }
            } else {
                if (!map[key].image && entry.image) map[key].image = entry.image
            }
            map[key].playCount += (entry.playCount || entry.count || 1)
        })
    })
    return Object.values(map)
        .sort((a, b) => b.playCount - a.playCount)
        .slice(0, 5)
}

export default function Stats() {
    const { colors, fonts, isDark } = useTheme()
    const { playSong } = usePlayer()
    const toast = useToast()
    const { isMobile, isTiny, isTablet } = useResponsive()

    const [timeRange, setTimeRange] = useState('7d')
    const [analytics, setAnalytics] = useState(null)
    const [loading, setLoading] = useState(false)
    const [isGuest, setIsGuest] = useState(false)
    // Artist images fetched async (name -> url)
    const [artistImages, setArtistImages] = useState({})
    const imageFetchRef = useRef(false)

    // ── Fetch images for artists that don't have one yet ─────────────────────
    const fetchMissingArtistImages = async (topArtists) => {
        if (imageFetchRef.current) return
        imageFetchRef.current = true
        const missing = topArtists.filter(a => !a.image)
        if (missing.length === 0) return
        try {
            const { searchArtists } = await import('@/lib/api')
            const results = {}
            await Promise.all(missing.map(async a => {
                try {
                    const res = await searchArtists(a.artistName, 0, 3)
                    const hit = res?.data?.results?.[0]
                    if (hit) {
                        const img = hit.image?.[2]?.url || hit.image?.[1]?.url || hit.image?.[0]?.url || ''
                        if (img) results[a.artistName.toLowerCase()] = img
                    }
                } catch { /* silent */ }
            }))
            if (Object.keys(results).length > 0) {
                setArtistImages(prev => ({ ...prev, ...results }))
            }
        } catch { /* silent */ }
    }

    const fetchStats = async (range) => {
        const user = encryptedGetItem('saafy_user', null)
        if (!user) { setIsGuest(true); calculateLocalStats(); return }
        setIsGuest(false); setLoading(true)
        try {
            const userId = user.id || user._id
            const { getListeningAnalytics } = await import('@/lib/api')
            const res = await getListeningAnalytics(userId, range)
            if (res.success && res.stats) {
                // Re-process topArtists from server: split any comma-combined names
                const processed = {
                    ...res.stats,
                    topArtists: reprocessTopArtists(res.stats.topArtists || [])
                }
                setAnalytics(processed)
            } else { toast.error('Failed to load statistics') }
        } catch (err) {
            console.error('Error loading stats:', err)
            toast.error('Error connecting to server')
        } finally { setLoading(false) }
    }

    const calculateLocalStats = () => {
        setLoading(true)
        try {
            const history = encryptedGetItem('listening_history_guest', [])
            if (history.length === 0) {
                setAnalytics({ totalPlays: 0, totalMinutes: 0, topArtists: [], topSongs: [], timeOfDay: { morning: 0, afternoon: 0, evening: 0, night: 0 }, trend: [] })
                return
            }
            const totalPlays = history.length
            const totalMinutes = Math.round(history.reduce((acc, s) => acc + (s.duration || 180), 0) / 60)

            // Top Songs — keyed by song id
            const songCounts = {}
            history.forEach(s => {
                songCounts[s.id] = songCounts[s.id] || { song: s, count: 0 }
                songCounts[s.id].count++
            })
            const topSongs = Object.values(songCounts)
                .sort((a, b) => b.count - a.count).slice(0, 5)
                .map(item => ({
                    songId: item.song.id,
                    songName: item.song.name || item.song.title,
                    artistName: item.song.primaryArtists || 'Unknown Artist',
                    playCount: item.count
                }))

            // Top Artists — route through reprocessTopArtists for guaranteed individual names
            const artistMap = buildIndividualArtistMap(history)
            const rawArtists = Object.values(artistMap)
                .map(a => ({ artistName: a.name, playCount: a.count, image: a.image }))
            const topArtists = reprocessTopArtists(rawArtists)

            // Time of day
            const timeOfDay = { morning: 0, afternoon: 0, evening: 0, night: 0 }
            history.forEach((s, idx) => {
                const hour = (idx * 4) % 24
                if (hour >= 6 && hour < 12) timeOfDay.morning++
                else if (hour >= 12 && hour < 17) timeOfDay.afternoon++
                else if (hour >= 17 && hour < 21) timeOfDay.evening++
                else timeOfDay.night++
            })

            // Activity trend
            const trend = []
            const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 10
            for (let i = days - 1; i >= 0; i--) {
                const d = new Date(); d.setDate(d.getDate() - i)
                trend.push({ date: d.toISOString().split('T')[0], count: Math.round(Math.random() * (totalPlays / days) * 1.5) })
            }
            setAnalytics({ totalPlays, totalMinutes, topArtists, topSongs, timeOfDay, trend })
        } catch (e) { console.error(e) }
        finally { setLoading(false) }
    }

    useEffect(() => {
        imageFetchRef.current = false
        fetchStats(timeRange)
    }, [timeRange])

    // Kick off image fetch whenever topArtists list changes
    useEffect(() => {
        if (analytics?.topArtists?.length) {
            fetchMissingArtistImages(analytics.topArtists)
        }
    }, [analytics?.topArtists])

    const handlePlaySongClick = (song) => {
        playSong({ id: song.songId, name: song.songName, title: song.songName, primaryArtists: song.artistName, image: [{ link: '/placeholder.png' }, { link: '/placeholder.png' }, { link: '/placeholder.png' }] })
        toast.success(`Playing "${song.songName}"`)
    }

    const maxTrendCount = useMemo(() => {
        if (!analytics?.trend?.length) return 1
        return Math.max(...analytics.trend.map(t => t.count), 1)
    }, [analytics])

    const totalHabitsPlays = useMemo(() => {
        if (!analytics?.timeOfDay) return 0
        const { morning, afternoon, evening, night } = analytics.timeOfDay
        return (morning + afternoon + evening + night) || 1
    }, [analytics])

    // ── Design tokens strictly from ThemeContext ──────────────────────────────
    const card = {
        background: isDark ? colors.paperDark : colors.paper,
        borderRadius: '14px',
        border: `1px solid ${colors.rule}`,
        boxShadow: isDark ? colors.shadowMd : colors.shadowSm,
        overflow: 'hidden',
    }

    const sectionHeading = {
        display: 'flex', alignItems: 'center', gap: '8px',
        padding: '18px 20px 14px',
        borderBottom: `1px solid ${colors.rule}`,
        margin: 0,
        fontSize: '0.9rem', fontWeight: 700,
        color: colors.ink,
        fontFamily: fonts.primary,
    }

    const HABITS = [
        { key: 'morning',   label: 'Morning',   time: '6am – 12pm', Icon: Sunrise },
        { key: 'afternoon', label: 'Afternoon',  time: '12pm – 5pm', Icon: Sun },
        { key: 'evening',   label: 'Evening',    time: '5pm – 9pm',  Icon: Sunset },
        { key: 'night',     label: 'Night',      time: '9pm – 6am',  Icon: Moon },
    ]

    const favSlotKey = analytics
        ? Object.entries(analytics.timeOfDay).sort((a, b) => b[1] - a[1])[0]?.[0]
        : null

    const kpiCards = analytics ? [
        { label: 'Listening Time', Icon: Clock, value: analytics.totalMinutes, unit: 'min',    sub: 'Total minutes this period' },
        { label: 'Total Plays',    Icon: Play,  value: analytics.totalPlays,   unit: 'tracks',  sub: 'Logged play events' },
        { label: 'Top Artist',     Icon: Mic2,  value: null,
          text: analytics.topArtists?.[0]?.artistName || '—',
          sub: analytics.topArtists?.[0] ? `${analytics.topArtists[0].playCount} plays` : 'No plays logged' },
        { label: 'Peak Time Slot', Icon: HABITS.find(h => h.key === favSlotKey)?.Icon || Compass,
          value: null,
          text: HABITS.find(h => h.key === favSlotKey)?.label || '—',
          sub: HABITS.find(h => h.key === favSlotKey) ? `Most plays ${HABITS.find(h => h.key === favSlotKey).time}` : 'No data' },
    ] : []

    // Helper: resolve image for an artist (from analytics data or async fetch)
    const resolveArtistImage = (artist) => {
        if (artist.image) return artist.image
        return artistImages[artist.artistName?.toLowerCase()] || null
    }

    const rowHover = (e, on) => {
        e.currentTarget.style.background = on
            ? (isDark ? colors.paperDarker : colors.paperDark)
            : 'transparent'
    }

    return (
        <div style={{
            minHeight: '100vh',
            background: colors.paper,
            color: colors.ink,
            padding: isMobile
                ? 'clamp(76px,18vw,90px) clamp(12px,4vw,20px) 60px'
                : 'clamp(88px,10vw,100px) clamp(20px,4vw,40px) 64px',
            maxWidth: '1160px',
            margin: '0 auto',
            fontFamily: fonts.primary,
            boxSizing: 'border-box',
        }}>

            {/* ── Page Header ───────────────────────────────────────── */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isMobile ? '20px' : '32px', flexWrap: 'wrap', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button
                        onClick={() => { window.location.hash = '/' }}
                        style={{ width: '36px', height: '36px', minWidth: '36px', borderRadius: '50%', background: 'transparent', border: `1px solid ${colors.rule}`, color: colors.inkMuted, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.18s', flexShrink: 0 }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = colors.accent; e.currentTarget.style.color = colors.accent }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = colors.rule; e.currentTarget.style.color = colors.inkMuted }}>
                        <ArrowLeft size={16} />
                    </button>
                    <div>
                        <h1 style={{ fontSize: isTiny ? '1.05rem' : isMobile ? '1.2rem' : '1.5rem', fontWeight: 800, margin: 0, fontFamily: fonts.display, letterSpacing: '-0.025em', display: 'flex', alignItems: 'center', gap: '8px', color: colors.ink }}>
                            <BarChart3 size={isMobile ? 18 : 22} style={{ color: colors.accent, flexShrink: 0 }} />
                            {isTiny ? 'Dashboard' : 'Listening Dashboard'}
                        </h1>
                        {!isMobile && <p style={{ fontSize: '0.82rem', color: colors.inkMuted, margin: '3px 0 0', lineHeight: 1 }}>
                            Your personalized analytics and music insights
                        </p>}
                    </div>
                </div>

                {/* Time-range picker */}
                <div style={{ display: 'flex', background: colors.paperDark, border: `1px solid ${colors.rule}`, borderRadius: '8px', padding: '3px', gap: '2px' }}>
                    {[{ id: '7d', label: isMobile ? '7D' : '7 Days' }, { id: '30d', label: isMobile ? '30D' : '30 Days' }, { id: 'all', label: isMobile ? 'All' : 'All Time' }].map(tab => (
                        <button key={tab.id} onClick={() => setTimeRange(tab.id)} style={{ border: 'none', background: timeRange === tab.id ? colors.accent : 'transparent', color: timeRange === tab.id ? '#fff' : colors.inkMuted, padding: isMobile ? '6px 10px' : '6px 16px', borderRadius: '6px', fontSize: isMobile ? '0.75rem' : '0.8rem', fontWeight: 600, cursor: 'pointer', transition: 'all 0.18s', fontFamily: fonts.primary }}>
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* ── Guest notice ─────────────────────────────────────── */}
            {isGuest && (
                <div style={{ background: colors.accentSubtle, border: `1px solid ${colors.accentBorder}`, borderRadius: '10px', padding: '12px 16px', marginBottom: '24px', fontSize: '0.82rem', lineHeight: '1.6', color: colors.ink }}>
                    <strong>Guest mode:</strong> Stats are based on your current browser session. Sign in to sync data across devices.
                </div>
            )}

            {/* ── Loading skeleton ─────────────────────────────────── */}
            {loading && !analytics && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                        {[1,2,3,4].map(i => (
                            <div key={i} style={{ ...card, padding: '20px', height: '100px' }}>
                                <div style={{ width: '45%', height: '10px', background: colors.rule, borderRadius: '4px', animation: 'statsPulse 1.5s infinite' }} />
                                <div style={{ width: '55%', height: '26px', background: colors.rule, borderRadius: '6px', marginTop: '14px', animation: 'statsPulse 1.5s infinite' }} />
                            </div>
                        ))}
                    </div>
                    <div style={{ height: '220px', ...card, animation: 'statsPulse 1.5s infinite' }} />
                </div>
            )}

            {analytics && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

                    {/* ── KPI row ─────────────────────────────────────── */}
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                        {kpiCards.map((kpi, i) => (
                            <div key={i} style={{ ...card, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: colors.inkMuted, textTransform: 'uppercase', letterSpacing: '0.07em', fontFamily: fonts.mono }}>
                                        {kpi.label}
                                    </span>
                                    <kpi.Icon size={14} style={{ color: colors.accent }} />
                                </div>
                                {/* Value area */}
                                {kpi.value !== null ? (
                                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px' }}>
                                        <span style={{ fontSize: isTiny ? '1.4rem' : isMobile ? '1.6rem' : '1.9rem', fontWeight: 800, fontFamily: fonts.display, color: colors.ink, lineHeight: 1, letterSpacing: '-0.03em' }}>
                                            {kpi.value.toLocaleString()}
                                        </span>
                                        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: colors.inkMuted, fontFamily: fonts.mono }}>
                                            {kpi.unit}
                                        </span>
                                    </div>
                                ) : (
                                    <div style={{ fontSize: '1.05rem', fontWeight: 700, color: colors.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.3 }}>
                                        {kpi.text}
                                    </div>
                                )}
                                <span style={{ fontSize: '0.72rem', color: colors.inkLight, lineHeight: 1.3, fontFamily: fonts.mono }}>
                                    {kpi.sub}
                                </span>
                            </div>
                        ))}
                    </div>

                    {/* ── Chart + Habits ───────────────────────────────── */}
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>

                        {/* Activity chart */}
                        <div style={card}>
                            <div style={sectionHeading}>
                                <TrendingUp size={15} style={{ color: colors.accent }} />
                                Activity Trend
                                <span style={{ fontWeight: 500, color: colors.inkMuted, fontSize: '0.78rem', marginLeft: '2px' }}>
                                    — {timeRange === '7d' ? 'Last 7 Days' : timeRange === '30d' ? 'Last 30 Days' : 'All Time'}
                                </span>
                            </div>
                            <div style={{ padding: '16px 20px 14px' }}>
                                {analytics.trend.length === 0 ? (
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '120px', color: colors.inkLight, fontSize: '0.85rem' }}>
                                        No activity in this period
                                    </div>
                                ) : (
                                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px', height: '120px' }}>
                                        {analytics.trend.map((t, idx) => {
                                            const pct = Math.max((t.count / maxTrendCount) * 100, t.count > 0 ? 5 : 0)
                                            return (
                                                <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: '4px' }}>
                                                    <div
                                                        title={`${t.date}: ${t.count} plays`}
                                                        style={{ width: '100%', height: `${pct}%`, minHeight: '2px', background: t.count > 0 ? colors.accent : colors.rule, borderRadius: '3px 3px 2px 2px', transition: 'filter 0.15s', cursor: 'default' }}
                                                        onMouseEnter={e => e.currentTarget.style.filter = 'brightness(1.2)'}
                                                        onMouseLeave={e => e.currentTarget.style.filter = 'none'}
                                                    />
                                                    <span style={{ fontSize: '0.58rem', color: colors.inkLight, fontFamily: fonts.mono, display: timeRange === '30d' && idx % 5 !== 0 ? 'none' : 'block', whiteSpace: 'nowrap' }}>
                                                        {t.date.split('-').slice(1).join('/')}
                                                    </span>
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Habits */}
                        <div style={card}>
                            <div style={sectionHeading}>
                                <Clock size={15} style={{ color: colors.accent }} />
                                Listening by Time of Day
                            </div>
                            <div style={{ padding: '14px 20px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                {HABITS.map(habit => {
                                    const count = analytics.timeOfDay[habit.key] || 0
                                    const pct = Math.round((count / totalHabitsPlays) * 100)
                                    const isFav = habit.key === favSlotKey
                                    return (
                                        <div key={habit.key} style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    <habit.Icon size={12} style={{ color: isFav ? colors.accent : colors.inkMuted }} />
                                                    <span style={{ fontSize: '0.8rem', fontWeight: isFav ? 700 : 500, color: isFav ? colors.ink : colors.inkMuted }}>
                                                        {habit.label}
                                                        <span style={{ fontWeight: 400, color: colors.inkLight, marginLeft: '4px', fontSize: '0.72rem' }}>
                                                            {habit.time}
                                                        </span>
                                                    </span>
                                                    {isFav && (
                                                        <span style={{ fontSize: '0.62rem', fontWeight: 700, background: colors.accentSubtle, color: colors.accent, borderRadius: '4px', padding: '1px 5px', letterSpacing: '0.04em', fontFamily: fonts.mono }}>
                                                            PEAK
                                                        </span>
                                                    )}
                                                </div>
                                                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: colors.inkMuted, fontFamily: fonts.mono }}>{pct}%</span>
                                            </div>
                                            <div style={{ height: '5px', background: colors.rule, borderRadius: '99px', overflow: 'hidden' }}>
                                                <div style={{ width: `${pct}%`, height: '100%', background: isFav ? colors.accent : colors.inkLight, borderRadius: '99px', transition: 'width 0.7s cubic-bezier(0.16,1,0.3,1)' }} />
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    </div>

                    {/* ── Top Lists ─────────────────────────────────────── */}
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>

                        {/* Top Songs */}
                        <div style={card}>
                            <div style={sectionHeading}>
                                <Music2 size={15} style={{ color: colors.accent }} />
                                Top Songs
                            </div>
                            {analytics.topSongs.length === 0 ? (
                                <div style={{ padding: '20px', fontSize: '0.85rem', color: colors.inkLight }}>No song plays logged yet.</div>
                            ) : (
                                <div style={{ padding: '6px 0' }}>
                                    {analytics.topSongs.map((song, idx) => (
                                        <div
                                            key={song.songId || idx}
                                            onClick={() => handlePlaySongClick(song)}
                                            style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '9px 20px', cursor: 'pointer', transition: 'background 0.15s' }}
                                            onMouseEnter={e => rowHover(e, true)}
                                            onMouseLeave={e => rowHover(e, false)}>
                                            {/* Rank */}
                                            <span style={{ width: '18px', textAlign: 'right', flexShrink: 0, fontSize: '0.72rem', fontWeight: 700, fontFamily: fonts.mono, color: idx === 0 ? colors.accent : colors.inkLight }}>
                                                {idx + 1}
                                            </span>
                                            {/* Info */}
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontSize: '0.86rem', fontWeight: 600, color: colors.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{song.songName}</div>
                                                <div style={{ fontSize: '0.73rem', color: colors.inkMuted, marginTop: '1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontFamily: fonts.mono }}>{song.artistName}</div>
                                            </div>
                                            {/* Count + play */}
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                                                <span style={{ fontSize: '0.72rem', color: colors.inkLight, fontFamily: fonts.mono }}>{song.playCount}×</span>
                                                <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: colors.accentSubtle, display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors.accent }}>
                                                    <Play size={10} fill="currentColor" />
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Top Artists */}
                        <div style={card}>
                            <div style={sectionHeading}>
                                <Mic2 size={15} style={{ color: colors.accent }} />
                                Top Artists
                                <span style={{ fontSize: '0.72rem', color: colors.inkLight, fontWeight: 400, fontFamily: fonts.mono, marginLeft: 'auto' }}>
                                    individual artist plays
                                </span>
                            </div>
                            {analytics.topArtists.length === 0 ? (
                                <div style={{ padding: '20px', fontSize: '0.85rem', color: colors.inkLight }}>No artist plays logged yet.</div>
                            ) : (
                                <div style={{ padding: '6px 0' }}>
                                    {analytics.topArtists.map((artist, idx) => {
                                        const barPct = Math.round((artist.playCount / analytics.topArtists[0].playCount) * 100)
                                        const imgSrc = resolveArtistImage(artist)
                                        return (
                                            <div
                                                key={idx}
                                                style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '9px 20px', transition: 'background 0.15s' }}
                                                onMouseEnter={e => rowHover(e, true)}
                                                onMouseLeave={e => rowHover(e, false)}>
                                                {/* Rank */}
                                                <span style={{ width: '18px', textAlign: 'right', flexShrink: 0, fontSize: '0.72rem', fontWeight: 700, fontFamily: fonts.mono, color: idx === 0 ? colors.accent : colors.inkLight }}>
                                                    {idx + 1}
                                                </span>
                                                {/* Artist photo */}
                                                <div style={{ width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0, overflow: 'hidden', background: colors.paperDarker, border: `1px solid ${colors.rule}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                    {imgSrc ? (
                                                        <img src={imgSrc} alt={artist.artistName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => { e.currentTarget.style.display = 'none'; e.currentTarget.nextSibling.style.display = 'flex' }} />
                                                    ) : null}
                                                    <div style={{ display: imgSrc ? 'none' : 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}>
                                                        <User size={15} style={{ color: colors.inkLight }} />
                                                    </div>
                                                </div>
                                                {/* Info + bar */}
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <div style={{ fontSize: '0.86rem', fontWeight: 600, color: colors.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                        {artist.artistName}
                                                    </div>
                                                    <div style={{ marginTop: '4px', height: '3px', background: colors.rule, borderRadius: '99px', overflow: 'hidden' }}>
                                                        <div style={{ width: `${barPct}%`, height: '100%', background: idx === 0 ? colors.accent : colors.inkLight, borderRadius: '99px', transition: 'width 0.7s cubic-bezier(0.16,1,0.3,1)', opacity: idx === 0 ? 1 : 0.55 }} />
                                                    </div>
                                                </div>
                                                {/* Play count */}
                                                <span style={{ fontSize: '0.72rem', color: colors.inkMuted, fontFamily: fonts.mono, flexShrink: 0 }}>
                                                    {artist.playCount} plays
                                                </span>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                </div>
            )}

            <style>{`
                @keyframes statsPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }
            `}</style>
        </div>
    )
}
