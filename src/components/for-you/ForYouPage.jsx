import { useMemo, useCallback } from 'react'
import ForYouHero from './ForYouHero'
import ForYouShelf from './ForYouShelf'
import ForYouJumpBackIn from './ForYouJumpBackIn'
import ForYouMoodBento from './ForYouMoodBento'
import ForYouLanguageHub from './ForYouLanguageHub'
import ForYouPageLayout from './ForYouPageLayout'
import ForYouShelfRail from './ForYouShelfRail'
import ForYouSpotlight from './ForYouSpotlight'
import ForYouRecommendationBanner from './ForYouRecommendationBanner'
import { FOR_YOU_PAGE_STYLES } from './forYouStyles'
import { getSongImageUrl, formatMixLanguages } from './forYouUtils'
import { getDefaultShelves, getRecommendationShelves } from './forYouSections'
import { getForYouCssVars } from './forYouTokens'

export default function ForYouPage({
  isMobile,
  isDark,
  colors,
  fonts,
  dominantColor: _dominantColor,
  getGreeting,
  formatDate,
  userDisplayName,
  currentSong,
  isPlaying,
  recommendations,
  recommendationsLoading,
  forYou,
  themed,
  discovery,
  loading,
  listeningHistory,
  handlePlaySong,
  addToQueue,
  handleRefresh,
  onShuffleAll,
}) {
  const inRecommendationMode = Boolean(currentSong && recommendations.length > 0)
  const featuredSongs = inRecommendationMode ? recommendations : forYou.songs || []
  const featuredLoading = inRecommendationMode ? recommendationsLoading : forYou.loading

  const heroBlurUrl = useMemo(() => {
    const src = getSongImageUrl(currentSong) || getSongImageUrl(featuredSongs[0])
    return src || null
  }, [currentSong, featuredSongs])

  const greetingLine = useMemo(() => {
    const base = getGreeting()
    if (userDisplayName) return `${base}, ${userDisplayName}`
    return base
  }, [getGreeting, userDisplayName])

  const contextLine = useMemo(() => {
    if (inRecommendationMode) {
      return `Tracks inspired by "${currentSong.name || currentSong.title}".`
    }
    return 'Personalized picks, moods, and regional highlights.'
  }, [inRecommendationMode, currentSong])

  const mixLanguageLine = useMemo(
    () => (!inRecommendationMode ? formatMixLanguages(forYou.metadata, discovery) : null),
    [inRecommendationMode, forYou.metadata, discovery]
  )

  const mixLanguagePills = useMemo(() => {
    if (!mixLanguageLine) return []
    return mixLanguageLine.split(' · ').map((s) => s.trim()).filter(Boolean)
  }, [mixLanguageLine])

  const scrollToShelf = useCallback((id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  const playFeaturedMix = useCallback(() => {
    if (!featuredSongs.length) return
    handlePlaySong(featuredSongs[0], featuredSongs)
  }, [featuredSongs, handlePlaySong])

  const playFirstInList = useCallback(
    (song, list) => {
      if (!song) return
      handlePlaySong(song, list || [song])
    },
    [handlePlaySong]
  )

  const shelves = useMemo(() => {
    if (inRecommendationMode) {
      return getRecommendationShelves({ recommendations, currentSong, themed })
    }
    return getDefaultShelves({ themed, discovery })
  }, [inRecommendationMode, recommendations, currentSong, themed, discovery])

  const spotlightSongs = featuredSongs
  const useFeaturedLayout = spotlightSongs.length >= 5

  const cssVars = useMemo(() => getForYouCssVars({ colors }), [colors])

  return (
    <div style={cssVars}>
      <style>{FOR_YOU_PAGE_STYLES}</style>
      <ForYouPageLayout>
        <ForYouHero
          isMobile={isMobile}
          isDark={isDark}
          colors={colors}
          fonts={fonts}
          heroBlurUrl={heroBlurUrl}
          greetingLine={greetingLine}
          contextLine={contextLine}
          mixLanguagePills={mixLanguagePills}
          formatDate={formatDate}
          featuredSongs={featuredSongs}
          featuredLoading={featuredLoading}
          currentSong={currentSong}
          isPlaying={isPlaying}
          inRecommendationMode={inRecommendationMode}
          compactArt={useFeaturedLayout}
          onPlayMix={playFeaturedMix}
          onShuffle={onShuffleAll}
          onRefresh={handleRefresh}
        />

        <ForYouJumpBackIn
          listeningHistory={listeningHistory}
          currentSong={currentSong}
          isMobile={isMobile}
          isDark={isDark}
          colors={colors}
          fonts={fonts}
          onPlaySong={handlePlaySong}
        />

        <ForYouShelf
          id="shelf-spotlight"
          title={inRecommendationMode ? 'Recommendations' : "Today's mix"}
          subtitle={featuredLoading ? 'Loading…' : `${spotlightSongs.length} tracks`}
          fonts={fonts}
          colors={colors}
        >
          {useFeaturedLayout ? (
            <ForYouSpotlight
              songs={spotlightSongs}
              loading={featuredLoading}
              onPlaySong={handlePlaySong}
              isMobile={isMobile}
            />
          ) : (
            <ForYouShelfRail
              songs={spotlightSongs}
              loading={featuredLoading}
              onPlaySong={handlePlaySong}
              onAddToQueue={addToQueue}
              isMobile={isMobile}
            />
          )}
        </ForYouShelf>

        {!inRecommendationMode && (
          <>
            <ForYouMoodBento
              themed={themed}
              isMobile={isMobile}
              isDark={isDark}
              colors={colors}
              fonts={fonts}
              onPlayFirst={playFirstInList}
              onScrollToShelf={scrollToShelf}
            />
            <ForYouLanguageHub
              discovery={discovery}
              isMobile={isMobile}
              isDark={isDark}
              colors={colors}
              fonts={fonts}
              onScrollToShelf={scrollToShelf}
              onPlayFirst={playFirstInList}
            />
          </>
        )}

        {inRecommendationMode && (
          <ForYouRecommendationBanner
            currentSong={currentSong}
            colors={colors}
            fonts={fonts}
            isDark={isDark}
            isMobile={isMobile}
          />
        )}

        {inRecommendationMode && themed.chill?.songs?.length > 0 && (
          <ForYouMoodBento
            themed={{ chill: themed.chill }}
            isMobile={isMobile}
            isDark={isDark}
            colors={colors}
            fonts={fonts}
            onPlayFirst={playFirstInList}
            onScrollToShelf={scrollToShelf}
          />
        )}

        {shelves.map((shelf) => (
          <ForYouShelf
            key={shelf.id}
            id={shelf.id}
            title={shelf.title}
            subtitle={shelf.subtitle}
            fonts={fonts}
            colors={colors}
            onShowAll={() => scrollToShelf(shelf.id)}
          >
            <ForYouShelfRail
              songs={shelf.songs}
              loading={inRecommendationMode ? recommendationsLoading : loading}
              onPlaySong={handlePlaySong}
              onAddToQueue={addToQueue}
              isMobile={isMobile}
            />
          </ForYouShelf>
        ))}
      </ForYouPageLayout>
    </div>
  )
}
