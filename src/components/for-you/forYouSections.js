/**
 * Declarative shelf config for default For You mode (max 4 carousels).
 */
export function getDefaultShelves({ themed, discovery }) {
  const shelves = []

  if (themed.trending?.songs?.length) {
    shelves.push({
      id: 'shelf-trending',
      title: themed.trending.title || 'Trending now',
      subtitle: "What's hot right now",
      songs: themed.trending.songs,
    })
  }

  if (discovery.hindi?.songs?.length) {
    shelves.push({
      id: 'shelf-hindi',
      title: 'Hindi highlights',
      subtitle: 'Indian top hits',
      songs: discovery.hindi.songs,
    })
  }

  if (discovery.english?.songs?.length) {
    shelves.push({
      id: 'shelf-english',
      title: 'English highlights',
      subtitle: 'International chart picks',
      songs: discovery.english.songs,
    })
  }

  const moodCandidates = [
    { key: 'party', data: themed.party },
    { key: 'chill', data: themed.chill },
    { key: 'romantic', data: themed.romantic },
    { key: 'workout', data: themed.workout },
  ].filter((m) => m.data?.songs?.length)

  if (moodCandidates.length > 0) {
    const dayIndex = new Date().getDate() % moodCandidates.length
    const pick = moodCandidates[dayIndex]
    shelves.push({
      id: `shelf-mood-${pick.key}`,
      title: pick.data.title || pick.key,
      subtitle: 'Mood mix of the day',
      songs: pick.data.songs,
    })
  }

  return shelves.slice(0, 4)
}

export function getRecommendationShelves({ recommendations, currentSong, themed }) {
  const shelves = []
  const trackName = currentSong?.name || currentSong?.title || 'this track'

  shelves.push({
    id: 'shelf-similar',
    title: `Similar to "${trackName}"`,
    subtitle: 'Top recommendations',
    songs: recommendations.slice(0, 8),
  })

  if (recommendations.length > 8) {
    shelves.push({
      id: 'shelf-more-like',
      title: 'More like this',
      subtitle: 'You might also enjoy',
      songs: recommendations.slice(8, 16),
    })
  }

  const filler = themed.chill?.songs?.length
    ? themed.chill
    : themed.party?.songs?.length
      ? themed.party
      : null

  if (filler?.songs?.length) {
    shelves.push({
      id: 'shelf-mood-filler',
      title: filler.title || 'Take a break',
      subtitle: 'Switch the vibe',
      songs: filler.songs,
    })
  }

  return shelves.slice(0, 3)
}

export const LANGUAGE_HUB_ITEMS = [
  { id: 'hindi', label: 'Hindi', shelfId: 'shelf-hindi', discoveryKey: 'hindi' },
  { id: 'english', label: 'English', shelfId: 'shelf-english', discoveryKey: 'english' },
  { id: 'punjabi', label: 'Punjabi', shelfId: 'shelf-punjabi', discoveryKey: 'punjabi' },
  { id: 'marathi', label: 'Marathi', shelfId: 'shelf-marathi', discoveryKey: 'marathi' },
]

export const MOOD_BENTO_ITEMS = [
  { key: 'trending', label: 'Trending', themedKey: 'trending', shelfId: 'shelf-trending' },
  { key: 'party', label: 'Party', themedKey: 'party', shelfId: 'shelf-mood-party' },
  { key: 'chill', label: 'Chill', themedKey: 'chill', shelfId: 'shelf-mood-chill' },
  { key: 'romantic', label: 'Romantic', themedKey: 'romantic', shelfId: 'shelf-mood-romantic' },
  { key: 'workout', label: 'Workout', themedKey: 'workout', shelfId: 'shelf-mood-workout' },
]
