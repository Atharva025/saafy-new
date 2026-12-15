/**
 * DISCOVERY ENGINE
 * Provides pseudo-personalized song discovery without authentication
 * 
 * Logic:
 * - Each visitor gets a unique session seed
 * - Seed determines which search queries/artists are used
 * - Songs rotate with each session, no repeats within session
 */

import { searchSongs, searchArtists } from './api'
import { safeGetStorage, safeSetStorage } from './security'
import { isImitation } from './isImitation'

// ============================================================================
// CURATED CONTENT POOLS
// ============================================================================

const DISCOVERY_POOLS = {
    hindi: {
        queries: [
            'Arijit Singh hits', 'Pritam songs', 'A.R. Rahman classics',
            'Shreya Ghoshal best', 'Neha Kakkar popular', 'Jubin Nautiyal',
            'Atif Aslam romantic', 'Sonu Nigam hits', 'Kumar Sanu classics',
            'Lata Mangeshkar', 'Kishore Kumar', 'Mohammed Rafi',
            'Honey Singh party', 'Badshah hits', 'Diljit Dosanjh hindi',
            'Shankar Mahadevan', 'Sunidhi Chauhan', 'Udit Narayan',
            'Bollywood romantic', 'Bollywood party songs', 'Bollywood 90s',
            'Bollywood 2000s hits', 'Hindi unplugged', 'Hindi lofi',
            'Bollywood dance', 'Hindi sad songs', 'Hindi motivational'
        ],
        displayName: 'Hindi'
    },
    english: {
        queries: [
            'Ed Sheeran hits', 'Taylor Swift popular', 'The Weeknd',
            'Dua Lipa songs', 'Post Malone', 'Drake hits',
            'Billie Eilish', 'Justin Bieber', 'Ariana Grande',
            'Bruno Mars', 'Maroon 5', 'Coldplay',
            'Imagine Dragons', 'OneRepublic', 'Chainsmokers',
            'Charlie Puth', 'Shawn Mendes', 'Khalid songs',
            'Pop hits 2024', 'English romantic', 'EDM party',
            'Hip hop hits', 'R&B smooth', 'Rock classics',
            'Indie pop', 'English acoustic', 'Trending English'
        ],
        displayName: 'English'
    },
    marathi: {
        queries: [
            'Marathi romantic songs', 'Marathi movie songs', 'Ajay Atul songs',
            'Shankar Mahadevan marathi', 'Avadhoot Gupte', 'Swapnil Bandodkar',
            'Bela Shende songs', 'Marathi lavani', 'Marathi natya sangeet',
            'Marathi unplugged', 'Marathi party songs', 'Marathi devotional',
            'Sairat songs', 'Marathi 90s', 'New marathi songs',
            'Marathi dj songs', 'Marathi sad songs', 'Marathi love songs'
        ],
        displayName: 'Marathi'
    },
    punjabi: {
        queries: [
            'Diljit Dosanjh hits', 'Sidhu Moosewala', 'AP Dhillon',
            'Karan Aujla songs', 'Guru Randhawa', 'Hardy Sandhu',
            'Jassie Gill', 'Ammy Virk songs', 'Jasmine Sandlas',
            'B Praak songs', 'Amrinder Gill', 'Gurdas Maan',
            'Punjabi party songs', 'Punjabi romantic', 'Punjabi bhangra',
            'Punjabi sad songs', 'New punjabi songs', 'Punjabi dj',
            'Punjabi hip hop', 'Punjabi wedding songs', 'Trending punjabi'
        ],
        displayName: 'Punjabi'
    }
}

// Themed discovery pools for varied content
const THEMED_POOLS = {
    trending: {
        queries: [
            'trending songs 2024', 'viral hits', 'top 100 songs',
            'chart toppers', 'most played songs', 'trending now',
            'popular this week', 'hot songs', 'latest hits'
        ],
        displayName: 'Trending Now'
    },
    party: {
        queries: [
            'party songs', 'dance hits', 'club music', 'party anthems',
            'upbeat songs', 'dance party', 'party mix', 'energetic music',
            'party playlist', 'club bangers', 'dj hits'
        ],
        displayName: 'Party Hits'
    },
    chill: {
        queries: [
            'chill vibes', 'relaxing music', 'lofi beats', 'calm songs',
            'study music', 'peaceful songs', 'ambient music', 'chill music',
            'relax playlist', 'mellow songs', 'easy listening'
        ],
        displayName: 'Chill Vibes'
    },
    romantic: {
        queries: [
            'romantic songs', 'love songs', 'romantic hits', 'love ballads',
            'romantic music', 'couples playlist', 'romantic melodies',
            'love music', 'romantic collection', 'love hits'
        ],
        displayName: 'Romantic'
    },
    workout: {
        queries: [
            'workout music', 'gym songs', 'fitness music', 'workout playlist',
            'exercise music', 'running songs', 'motivation music',
            'workout hits', 'gym motivation', 'high energy music'
        ],
        displayName: 'Workout Energy'
    }
}

// ============================================================================
// SESSION SEED MANAGEMENT
// ============================================================================

// In-memory seed - new on every page load for truly fresh content
let currentSeed = null

/**
 * Generate a random seed using timestamp + random for maximum uniqueness
 */
function generateSessionSeed() {
    return Math.floor(Date.now() % 1000000) + Math.floor(Math.random() * 100000)
}

/**
 * Get seed for current page load
 * Generates fresh seed on first call per page load
 * Every reload = new content
 */
function getSessionSeed() {
    if (currentSeed === null) {
        currentSeed = generateSessionSeed()
    }
    return currentSeed
}

/**
 * Seeded random number generator
 * Same seed = same sequence of "random" numbers
 */
function seededRandom(seed) {
    const x = Math.sin(seed++) * 10000
    return x - Math.floor(x)
}

/**
 * Shuffle array using seeded randomness
 */
function seededShuffle(array, seed) {
    const result = [...array]
    let currentSeed = seed

    for (let i = result.length - 1; i > 0; i--) {
        const random = seededRandom(currentSeed++)
        const j = Math.floor(random * (i + 1))
            ;[result[i], result[j]] = [result[j], result[i]]
    }

    return result
}

/**
 * Pick N items from array using seeded randomness
 */
function seededPick(array, count, seed) {
    const shuffled = seededShuffle(array, seed)
    return shuffled.slice(0, count)
}

// ============================================================================
// DISCOVERY FUNCTIONS
// ============================================================================

/**
 * Get discovery query for a language based on session seed
 */
function getDiscoveryQuery(language, index = 0) {
    const seed = getSessionSeed()
    const pool = DISCOVERY_POOLS[language]

    if (!pool) return null

    // Use seed + language hash + index for variety
    const languageHash = language.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
    const querySeed = seed + languageHash + (index * 17)

    const shuffled = seededShuffle(pool.queries, querySeed)
    return shuffled[0]
}

/**
 * Fetch discovery songs for a specific language
 */
export async function getDiscoverySongs(language, limit = 10) {
    const query = getDiscoveryQuery(language)

    if (!query) {
        return { success: false, songs: [], error: 'Unknown language' }
    }

    try {
        const response = await searchSongs(query, 0, limit)

        if (response.success && response.data?.results) {
            return {
                success: true,
                songs: response.data.results,
                query: query, // For debugging
                language: DISCOVERY_POOLS[language].displayName
            }
        }

        return { success: false, songs: [], error: 'No results' }
    } catch (error) {
        return { success: false, songs: [], error: error.message }
    }
}

/**
 * Fetch discovery content for all configured languages
 */
export async function getAllDiscoveryContent(songsPerLanguage = 8) {
    const languages = Object.keys(DISCOVERY_POOLS)
    const results = {}

    // Fetch all in parallel
    const promises = languages.map(async (lang) => {
        const data = await getDiscoverySongs(lang, songsPerLanguage)
        return { lang, data }
    })

    const resolved = await Promise.all(promises)

    resolved.forEach(({ lang, data }) => {
        results[lang] = data
    })

    return results
}

/**
 * Get a "For You" mix - random songs from all languages with variety
 * Enhanced to create more engaging, diverse discovery experience
 */
export async function getForYouMix(limit = 12) {
    const seed = getSessionSeed()
    const languages = Object.keys(DISCOVERY_POOLS)

    // Pick 3-4 languages for variety (more than before for richer mix)
    const languageCount = 3 + (seed % 2) // 3 or 4 languages
    const selectedLanguages = seededPick(languages, languageCount, seed)

    const allSongs = []
    const songsPerLanguage = Math.ceil(limit / languageCount) + 8 // Extra songs for filtering

    // Fetch songs from each language in parallel
    const promises = selectedLanguages.map(lang => getDiscoverySongs(lang, songsPerLanguage))
    const results = await Promise.allSettled(promises)

    results.forEach(result => {
        if (result.status === 'fulfilled' && result.value.success) {
            allSongs.push(...result.value.songs)
        }
    })

    // Shuffle the combined results with extra randomness
    const shuffled = seededShuffle(allSongs, seed + 999)

    // Ensure unique songs (no duplicates by ID)
    const unique = []
    const seenIds = new Set()

    for (const song of shuffled) {
        if (!seenIds.has(song.id) && !isImitation(song) && unique.length < limit) {
            seenIds.add(song.id)
            unique.push(song)
        }
    }

    return {
        success: true,
        songs: unique,
        title: 'For You',
        metadata: {
            languages: selectedLanguages,
            totalFetched: allSongs.length,
            seed: seed
        }
    }
}

/**
 * Fetch themed discovery content (Trending, Party, Chill, etc.)
 */
export async function getThemedContent(theme, limit = 10) {
    const pool = THEMED_POOLS[theme]
    if (!pool) {
        return { success: false, songs: [], error: 'Unknown theme' }
    }

    const seed = getSessionSeed()
    const themeHash = theme.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
    const querySeed = seed + themeHash
    const shuffled = seededShuffle(pool.queries, querySeed)
    const query = shuffled[0]

    try {
        const response = await searchSongs(query, 0, limit * 2)
        if (response.success && response.data?.results) {
            return {
                success: true,
                songs: response.data.results.filter((s) => !isImitation(s)).slice(0, limit),
                title: pool.displayName,
                query: query
            }
        }
        return { success: false, songs: [], error: 'No results' }
    } catch (error) {
        return { success: false, songs: [], error: error.message }
    }
}

/**
 * Get all themed content in parallel
 */
export async function getAllThemedContent(songsPerTheme = 10) {
    const themes = Object.keys(THEMED_POOLS)
    const results = {}

    const promises = themes.map(async (theme) => {
        const data = await getThemedContent(theme, songsPerTheme)
        return { theme, data }
    })

    const resolved = await Promise.allSettled(promises)
    resolved.forEach((result) => {
        if (result.status === 'fulfilled') {
            const { theme, data } = result.value
            results[theme] = data
        }
    })

    return results
}

/**
 * Generate a new seed (for "refresh" button)
 * Resets the in-memory seed so next calls get fresh content
 */
export function refreshDiscovery() {
    currentSeed = generateSessionSeed()
    return currentSeed
}

/**
 * Get display names for languages
 */
export function getLanguageDisplayName(language) {
    return DISCOVERY_POOLS[language]?.displayName || language
}

/**
 * Get all available languages
 */
export function getAvailableLanguages() {
    return Object.keys(DISCOVERY_POOLS)
}

/**
 * Fetch fresh songs for a specific category key (language or theme)
 * with a randomized query and page index to ensure new content is returned
 */
export async function getFreshSongsForCategory(categoryKey, limit = 16) {
    const isLanguage = DISCOVERY_POOLS[categoryKey] !== undefined
    const pool = isLanguage ? DISCOVERY_POOLS[categoryKey] : THEMED_POOLS[categoryKey]

    if (!pool) {
        return { success: false, songs: [], error: 'Unknown category' }
    }

    // Pick a random query from the queries array
    const randomIndex = Math.floor(Math.random() * pool.queries.length)
    const query = pool.queries[randomIndex]

    // Use a random page index (0 to 3) for variety
    const page = Math.floor(Math.random() * 4)

    try {
        const response = await searchSongs(query, page, limit)
        if (response.success && response.data?.results) {
            // Shuffle the songs randomly for extra freshness
            const shuffled = [...response.data.results].sort(() => Math.random() - 0.5)
            return {
                success: true,
                songs: shuffled,
                title: pool.displayName,
                query: query,
                page: page
            }
        }
        return { success: false, songs: [], error: 'No results returned' }
    } catch (error) {
        return { success: false, songs: [], error: error.message }
    }
}

/**
 * Fetch more songs for a specific query and page index (for "Load More" pagination)
 */
export async function getMoreSongsForCategory(categoryKey, query, page, limit = 16) {
    const isLanguage = DISCOVERY_POOLS[categoryKey] !== undefined
    const pool = isLanguage ? DISCOVERY_POOLS[categoryKey] : THEMED_POOLS[categoryKey]

    if (!pool) {
        return { success: false, songs: [], error: 'Unknown category' }
    }

    try {
        const response = await searchSongs(query, page, limit)
        if (response.success && response.data?.results) {
            // Shuffle the songs randomly
            const shuffled = [...response.data.results].sort(() => Math.random() - 0.5)
            return {
                success: true,
                songs: shuffled
            }
        }
        return { success: false, songs: [], error: 'No more results' }
    } catch (error) {
        return { success: false, songs: [], error: error.message }
    }
}


