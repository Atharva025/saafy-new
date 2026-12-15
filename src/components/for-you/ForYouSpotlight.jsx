import { useState } from 'react'
import { usePlayer } from '@/context/PlayerContext'
import { useTheme } from '@/context/ThemeContext'
import { useResponsive } from '@/hooks/useResponsive'
import { getSongImageUrl } from './forYouUtils'
import { getSurfaceRaised } from './forYouTokens'
import ForYouTrackRow from './ForYouTrackRow'
import ForYouShelfSkeleton from './ForYouShelfSkeleton'

function SegmentTabs({ active, onChange, colors, fonts, labels }) {
  return (
    <div style={{ display: 'flex', gap: '16px', borderBottom: `1px solid ${colors.border}`, marginBottom: '12px' }}>
      {labels.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          style={{
            border: 'none',
            background: 'none',
            padding: '8px 0',
            marginBottom: '-1px',
            cursor: 'pointer',
            fontFamily: fonts.primary,
            fontSize: '0.875rem',
            fontWeight: active === id ? 600 : 500,
            color: active === id ? colors.ink : colors.inkMuted,
            borderBottom: active === id ? `2px solid ${colors.ink}` : '2px solid transparent',
          }}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export default function ForYouSpotlight({ songs, loading, onPlaySong, isMobile: isMobileProp }) {
  const { colors, fonts, isDark } = useTheme()
  const { isMobile: isMobileHook } = useResponsive()
  const isMobile = isMobileProp ?? isMobileHook
  const { currentSong, isPlaying } = usePlayer()
  const [tab, setTab] = useState('mix')
  const surface = getSurfaceRaised(isDark, colors)

  if (loading) return <ForYouShelfSkeleton isDark={isDark} colors={colors} isMobile={isMobile} count={4} />
  if (!songs?.length || songs.length < 5) return null

  const [hero, ...rest] = songs
  const half = Math.ceil(rest.length / 2)
  const sidebarSongs = tab === 'mix' ? rest.slice(0, half) : rest.slice(half)

  const handlePlay = (song) => onPlaySong?.(song, songs)
  const heroImg = getSongImageUrl(hero)
  const tabLabels = [
    { id: 'mix', label: 'In this mix' },
    { id: 'more', label: 'More picks' },
  ]

  if (isMobile) {
    return (
      <div>
        <button
          type="button"
          onClick={() => handlePlay(hero)}
          style={{
            display: 'flex',
            gap: '14px',
            width: '100%',
            padding: '12px 0',
            marginBottom: '8px',
            border: 'none',
            borderBottom: `1px solid ${colors.border}`,
            background: 'transparent',
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          {heroImg && (
            <img src={heroImg} alt="" style={{ width: 80, height: 80, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }} />
          )}
          <div style={{ minWidth: 0, alignSelf: 'center' }}>
            <div style={{ fontFamily: fonts.primary, fontSize: '0.75rem', color: colors.inkMuted, marginBottom: '4px' }}>Featured</div>
            <div style={{ fontFamily: fonts.display, fontSize: '1.125rem', fontWeight: 700, color: colors.ink }}>{hero.name || hero.title}</div>
            <div style={{ fontFamily: fonts.primary, fontSize: '0.875rem', color: colors.inkMuted, marginTop: '4px' }}>{hero.primaryArtists}</div>
          </div>
        </button>
        <SegmentTabs active={tab} onChange={setTab} colors={colors} fonts={fonts} labels={tabLabels} />
        {sidebarSongs.slice(0, 6).map((song, i) => (
          <ForYouTrackRow
            key={song.id}
            song={song}
            index={i}
            onPlay={handlePlay}
            fonts={fonts}
            colors={colors}
            isDark={isDark}
            isActive={currentSong?.id === song.id}
            isPlaying={isPlaying}
          />
        ))}
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: '32px', alignItems: 'start' }}>
      <button
        type="button"
        onClick={() => handlePlay(hero)}
        style={{
          padding: 0,
          border: surface.border,
          borderRadius: 'var(--fy-radius, 8px)',
          overflow: 'hidden',
          background: colors.paperDarker,
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        {heroImg && <img src={heroImg} alt="" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', display: 'block' }} />}
        <div style={{ padding: '12px' }}>
          <div style={{ fontFamily: fonts.primary, fontWeight: 600, fontSize: '0.9375rem', color: colors.ink }}>{hero.name || hero.title}</div>
          <div style={{ fontFamily: fonts.primary, fontSize: '0.8125rem', color: colors.inkMuted, marginTop: '4px' }}>{hero.primaryArtists}</div>
        </div>
      </button>
      <div>
        <SegmentTabs active={tab} onChange={setTab} colors={colors} fonts={fonts} labels={tabLabels} />
        {sidebarSongs.slice(0, 8).map((song, i) => (
          <ForYouTrackRow
            key={song.id}
            song={song}
            index={i}
            onPlay={handlePlay}
            fonts={fonts}
            colors={colors}
            isDark={isDark}
            isActive={currentSong?.id === song.id}
            isPlaying={isPlaying}
          />
        ))}
      </div>
    </div>
  )
}
