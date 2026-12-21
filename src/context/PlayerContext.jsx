import { createContext, useContext, useReducer, useRef, useEffect, useState, useCallback, useMemo } from 'react'
import { authenticatedFetch, getSong, addSongToRecommender, getRecommendations, searchSongs, syncSession, trackPlay, getFavorites, addFavorite, removeFavorite, syncCloudSettings, getCloudSettings, getListeningHistoryFromDb } from '@/lib/api'
import { getForYouMix } from '@/lib/discovery'
import { onMediaControl } from '@/lib/desktop'
import { encryptedGetItem, encryptedSetItem } from '@/lib/encryption'
import { addToSessionPlayedSongs, hasBeenPlayedInSession } from '@/utils/sessionStorage'
import { extractDominantColor } from '@/utils/colorExtractor'
import { cacheSong, getCachedSong } from '@/lib/offlineCache'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { adjustColorForTheme } from '@/lib/utils'


// ============================================================================
// PRODUCTION-SAFE LOGGER
// ============================================================================
const IS_DEV = import.meta.env.DEV

// Phones and tablets (including iPadOS, which reports itself as a Mac).
const isTouchDevice = () =>
    typeof navigator !== 'undefined' &&
    (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Mac/i.test(navigator.platform || '') && navigator.maxTouchPoints > 1))

const log = {
    info: (...args) => IS_DEV && console.log(...args),
    warn: (...args) => IS_DEV && console.warn(...args),
    error: (...args) => IS_DEV && console.error(...args)
}

// ============================================================================
// CONTEXT & STATE
// ============================================================================

const PlayerContext = createContext()
// Same value without `progress`, so only the few components that draw the seek bar
// re-render on every playback tick instead of the whole app.
const PlayerCoreContext = createContext()
const PlayerProgressContext = createContext(0)

const getSafeLocalStorage = (key, fallback) => {
    try {
        const item = localStorage.getItem(key)
        if (!item) return fallback
        const parsed = JSON.parse(item)
        if (Array.isArray(fallback) && !Array.isArray(parsed)) {
            return fallback
        }
        return parsed
    } catch {
        return fallback
    }
}

const getInitialState = () => {
    const currentSong = getSafeLocalStorage('saafy_current_song', null)
    const queue = getSafeLocalStorage('saafy_queue', [])

    let volume = 0.7
    try {
        const storedVolume = localStorage.getItem('saafy_volume')
        if (storedVolume !== null) {
            volume = parseFloat(storedVolume)
            if (isNaN(volume)) volume = 0.7
        }
    } catch { }

    const repeatMode = localStorage.getItem('saafy_repeat_mode') || 'none'
    const shuffleMode = localStorage.getItem('saafy_shuffle_mode') === 'true'

    return {
        currentSong,
        isPlaying: false,
        queue,
        history: [], // Previously played songs
        originalQueue: [], // For shuffle/unshuffle
        volume,
        progress: 0,
        duration: 0,
        repeatMode,
        shuffleMode,
        contextQueue: [], // The source playlist/album that was played
        error: null
    }
}

const initialState = getInitialState()

const appendUnique = (list, newItems) => {
    const existingIds = new Set(list.map(s => s.id))
    const unique = newItems.filter(s => !existingIds.has(s.id))
    return [...list, ...unique]
}

// ============================================================================
// REDUCER
// ============================================================================

const playerReducer = (state, action) => {
    switch (action.type) {
        case 'SET_CURRENT_SONG':
            return {
                ...state,
                currentSong: action.payload,
                progress: 0,
                error: null
            }

        case 'UPDATE_CURRENT_SONG':
            return {
                ...state,
                currentSong: action.payload
            }

        case 'SET_PLAYING':
            return {
                ...state,
                isPlaying: action.payload
            }

        case 'PLAY_NOW': {
            // Play a song immediately, add it to history
            const { song, context } = action.payload
            return {
                ...state,
                currentSong: song,
                history: state.currentSong ? [...state.history, state.currentSong] : state.history,
                queue: context || state.queue,
                contextQueue: context || state.contextQueue,
                progress: 0,
                error: null
            }
        }

        case 'PLAY_CONTEXT': {
            // Play from a playlist/album context
            const { songs, startIndex = 0 } = action.payload
            const currentSong = songs[startIndex]
            const upcomingSongs = songs.slice(startIndex + 1)

            return {
                ...state,
                currentSong,
                queue: upcomingSongs,
                contextQueue: songs,
                originalQueue: state.shuffleMode ? state.originalQueue : upcomingSongs,
                history: [],
                progress: 0,
                error: null
            }
        }

        case 'ADD_TO_QUEUE': {
            // Append song to the end of the queue
            const song = action.payload
            const currentQueue = Array.isArray(state.queue) ? state.queue : []
            if (currentQueue.find(s => s.id === song.id)) {
                return state // Already in queue
            }
            const nextQueue = [...currentQueue, song]
            return {
                ...state,
                queue: nextQueue,
                originalQueue: state.shuffleMode
                    ? [...(Array.isArray(state.originalQueue) ? state.originalQueue : []), song]
                    : nextQueue
            }
        }

        case 'ADD_TO_END': {
            // Add song to end of queue
            const song = action.payload
            const currentQueue = Array.isArray(state.queue) ? state.queue : []
            if (currentQueue.find(s => s.id === song.id)) {
                return state
            }
            const nextQueue = [...currentQueue, song]
            return {
                ...state,
                queue: nextQueue,
                originalQueue: state.shuffleMode
                    ? [...(Array.isArray(state.originalQueue) ? state.originalQueue : []), song]
                    : nextQueue
            }
        }

        case 'EXTEND_QUEUE': {
            // For autoplay queue extension
            const currentQueue = Array.isArray(state.queue) ? state.queue : []
            const currentOriginalQueue = Array.isArray(state.originalQueue) ? state.originalQueue : []
            return {
                ...state,
                queue: appendUnique(currentQueue, action.payload),
                originalQueue: state.shuffleMode
                    ? appendUnique(currentOriginalQueue, action.payload)
                    : appendUnique(currentQueue, action.payload)
            }
        }

        case 'REMOVE_FROM_QUEUE': {
            const index = action.payload
            const currentQueue = Array.isArray(state.queue) ? state.queue : []
            const currentOriginalQueue = Array.isArray(state.originalQueue) ? state.originalQueue : []
            return {
                ...state,
                queue: currentQueue.filter((_, idx) => idx !== index),
                originalQueue: currentOriginalQueue.filter((_, idx) => idx !== index)
            }
        }

        case 'REORDER_QUEUE': {
            const { startIndex, endIndex } = action.payload
            const currentQueue = Array.isArray(state.queue) ? state.queue : []
            const result = Array.from(currentQueue)
            const [removed] = result.splice(startIndex, 1)
            result.splice(endIndex, 0, removed)
            return {
                ...state,
                queue: result,
                originalQueue: state.shuffleMode ? state.originalQueue : result
            }
        }

        case 'PLAY_NEXT': {
            // Move to next song in queue
            const currentQueue = Array.isArray(state.queue) ? state.queue : []
            if (currentQueue.length === 0) {
                return state
            }

            const [nextSong, ...remainingQueue] = currentQueue

            return {
                ...state,
                currentSong: nextSong,
                queue: remainingQueue,
                history: state.currentSong ? [...state.history, state.currentSong] : state.history,
                progress: 0
            }
        }

        case 'PLAY_PREVIOUS': {
            // Go back in history
            if (state.history.length === 0) {
                return state
            }

            const previousSong = state.history[state.history.length - 1]
            const newHistory = state.history.slice(0, -1)
            const currentQueue = Array.isArray(state.queue) ? state.queue : []

            return {
                ...state,
                currentSong: previousSong,
                queue: state.currentSong ? [state.currentSong, ...currentQueue] : currentQueue,
                history: newHistory,
                progress: 0
            }
        }

        case 'CLEAR_QUEUE':
            return {
                ...state,
                queue: [],
                originalQueue: []
            }

        // Puts several songs in at once: at the front, or at the end.
        case 'QUEUE_SONGS': {
            const { songs, next } = action.payload
            const ids = new Set(songs.map(s => s.id))
            const add = (list) => {
                const current = Array.isArray(list) ? list : []
                if (next) return [...songs, ...current.filter(s => !ids.has(s.id))]
                const have = new Set(current.map(s => s.id))
                return [...current, ...songs.filter(s => !have.has(s.id))]
            }
            const queue = add(state.queue)
            return { ...state, queue, originalQueue: state.shuffleMode ? add(state.originalQueue) : queue }
        }

        case 'UNQUEUE_SONGS': {
            const without = (list) => (Array.isArray(list) ? list : []).filter(s => !action.payload.includes(s.id))
            return { ...state, queue: without(state.queue), originalQueue: without(state.originalQueue) }
        }

        case 'SET_QUEUE':
            return {
                ...state,
                queue: action.payload,
                originalQueue: state.shuffleMode ? state.originalQueue : action.payload
            }

        case 'SET_VOLUME':
            return {
                ...state,
                volume: action.payload
            }

        case 'SET_PROGRESS':
            return {
                ...state,
                progress: action.payload
            }

        case 'SET_DURATION':
            return {
                ...state,
                duration: action.payload
            }

        case 'SET_REPEAT_MODE':
            return {
                ...state,
                repeatMode: action.payload
            }

        case 'TOGGLE_SHUFFLE': {
            const currentQueue = Array.isArray(state.queue) ? state.queue : []
            if (!state.shuffleMode) {
                // Enable shuffle
                const shuffled = [...currentQueue]
                for (let i = shuffled.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
                }

                return {
                    ...state,
                    shuffleMode: true,
                    originalQueue: currentQueue,
                    queue: shuffled
                }
            } else {
                // Disable shuffle
                return {
                    ...state,
                    shuffleMode: false,
                    queue: Array.isArray(state.originalQueue) ? state.originalQueue : [],
                    originalQueue: []
                }
            }
        }

        case 'SET_ERROR':
            return {
                ...state,
                error: action.payload,
                isPlaying: false
            }

        case 'CLEAR_ERROR':
            return {
                ...state,
                error: null
            }

        default:
            return state
    }
}

// Helper to generate a synthetic impulse response for convolution reverb
function createReverbImpulseResponse(audioContext, type) {
    let duration = 2.5;
    let decay = 2.0;

    if (type === 'Cozy Room') {
        duration = 0.8;
        decay = 0.6;
    } else if (type === 'Concert Hall') {
        duration = 2.5;
        decay = 1.8;
    } else if (type === 'Cathedral') {
        duration = 5.0;
        decay = 4.0;
    } else if (type === 'Deep Cave') {
        duration = 4.0;
        decay = 3.5;
    }

    const sampleRate = audioContext.sampleRate;
    const length = sampleRate * duration;
    const impulse = audioContext.createBuffer(2, length, sampleRate);
    const left = impulse.getChannelData(0);
    const right = impulse.getChannelData(1);

    for (let i = 0; i < length; i++) {
        const decayFactor = Math.exp(-i / (sampleRate * decay));
        left[i] = (Math.random() * 2 - 1) * decayFactor;
        right[i] = (Math.random() * 2 - 1) * decayFactor;
    }
    return impulse;
}

// ============================================================================
// PROVIDER COMPONENT
// ============================================================================

export function PlayerProvider({ children }) {
    const { isDark } = useTheme()
    const toast = useToast()
    const [state, dispatch] = useReducer(playerReducer, initialState)
    const audioRef = useRef(null)
    const audio1Ref = useRef(null)
    const audio2Ref = useRef(null)
    const [activeAudioIndex, setActiveAudioIndex] = useState(1)
    const [crossfadeTime, setCrossfadeTime] = useState(() => {
        const val = localStorage.getItem('saafy_settings_crossfade')
        return val !== null ? parseInt(val, 10) : 0
    })
    const crossfadeTriggeredRef = useRef(false)
    const crossfadeIntervalRef = useRef(null)
    const playLoggedRef = useRef(false)
    const source1Ref = useRef(null)
    const source2Ref = useRef(null)

    const autoQueueingRef = useRef(false)
    const defaultFaviconRef = useRef(null)
    const defaultFaviconTypeRef = useRef(null)

    // Refs to store the latest action handlers to prevent stale closure issues in event listeners
    const togglePlayRef = useRef(null)
    const handleNextRef = useRef(null)
    const handlePreviousRef = useRef(null)


    // Recommendations state
    const [recommendations, setRecommendations] = useState([])
    const [recommendationsLoading, setRecommendationsLoading] = useState(false)
    const [currentRecommendedSongId, setCurrentRecommendedSongId] = useState(null)

    // Playlist system state
    const [playlists, setPlaylists] = useState([])
    const [playlistsLoading, setPlaylistsLoading] = useState(false)
    const [likedSongs, setLikedSongs] = useState([])

    // DSP & Audio Effects state / refs
    const eqFiltersRef = useRef([])
    const convolverNodeRef = useRef(null)
    const dryGainRef = useRef(null)
    const wetGainRef = useRef(null)
    const vocalReducerNodeRef = useRef(null)
    const audioContextRef = useRef(null)
    const analyserRef = useRef(null)
    const [analyserNode, setAnalyserNode] = useState(null)
    const gainNode1Ref = useRef(null)
    const gainNode2Ref = useRef(null)
    const normalizationGainRef = useRef(null)
    const loudnessSamplesRef = useRef({ sumSq: 0, count: 0, lastCalculatedSongId: null })

    const [vocalReducerEnabled, setVocalReducerEnabled] = useState(() => {
        return getSafeLocalStorage('saafy_dsp_vocal_reducer', false)
    })

    const [eqGains, setEqGains] = useState(() => {
        return getSafeLocalStorage('saafy_dsp_eq_gains', [0, 0, 0, 0, 0])
    })
    const [eqPreset, setEqPresetState] = useState(() => {
        return getSafeLocalStorage('saafy_dsp_eq_preset', 'Flat')
    })

    const [reverbEnabled, setReverbEnabled] = useState(() => {
        return getSafeLocalStorage('saafy_dsp_reverb_enabled', false)
    })
    const [reverbMix, setReverbMix] = useState(() => {
        return getSafeLocalStorage('saafy_dsp_reverb_mix', 0.3)
    })
    const [reverbType, setReverbType] = useState(() => {
        return getSafeLocalStorage('saafy_dsp_reverb_type', 'Concert Hall')
    })

    // Premium Settings
    const [settings, setSettings] = useState(() => {
        return getSafeLocalStorage('saafy_settings_premium', {
            dynamicAccent: true,
            smartAutoplay: true,
            loudnessNormalization: true,
            songRadioAutoplay: true
        })
    })

    // Playlist loop context state
    const [playlistLoopSongs, setPlaylistLoopSongs] = useState(null)

    // Dominant color extraction for dynamic backdrop color sync
        const [dominantColor, setDominantColor] = useState(null)

    // Sleep Timer
    const [sleepTimerTimeLeft, setSleepTimerTimeLeft] = useState(null)
    const [sleepTimerType, setSleepTimerType] = useState(null) // 'time' | 'track-end'
    const sleepTimerTypeRef = useRef(null)

    useEffect(() => {
        sleepTimerTypeRef.current = sleepTimerType
    }, [sleepTimerType])

    useEffect(() => {
        if (sleepTimerType !== 'time' || sleepTimerTimeLeft === null || sleepTimerTimeLeft <= 0) return

        const timer = setTimeout(() => {
            setSleepTimerTimeLeft(prev => {
                if (prev <= 1) {
                    const audio = activeAudioIndex === 1 ? audio1Ref.current : audio2Ref.current
                    if (audio) {
                        audio.pause()
                    }
                    dispatch({ type: 'SET_PLAYING', payload: false })
                    setSleepTimerType(null)
                    toast.show('Sleep Timer', 'Playback paused by sleep timer.', 'info')
                    return null
                }
                return prev - 1
            })
        }, 1000)

        return () => clearTimeout(timer)
    }, [sleepTimerTimeLeft, sleepTimerType, activeAudioIndex, toast])

    // Custom EQ Presets
    const [customEqPresets, setCustomEqPresets] = useState(() => {
        const val = localStorage.getItem('saafy_dsp_custom_eq_presets')
        return val ? JSON.parse(val) : []
    })

    // Listening History state
    const [listeningHistory, setListeningHistory] = useState([])

    // Liked Songs state
    const [likedSongIds, setLikedSongIds] = useState(new Set())

    // Fullscreen Immersive Playback Mode state
    const [isImmersiveOpen, setIsImmersiveOpen] = useState(false)

    // Side-panel Queue state
    const [isQueueOpen, setIsQueueOpen] = useState(false)
    const toggleQueue = useCallback(() => setIsQueueOpen(v => !v), [])

    // Setup visualizer analyser logic safely
    const initAudioAnalyser = useCallback(() => {
        if (analyserRef.current) return
        // On phones and tablets the page must play straight through its <audio> element. Routing it
        // through Web Audio (equaliser, effects, visualiser) makes the browser silence it when the
        // screen locks or the tab goes to the background, so those effects are desktop-only.
        if (isTouchDevice()) return
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext
            if (!AudioContextClass) return

            const audioContext = new AudioContextClass()
            const analyser = audioContext.createAnalyser()

            // Connect element sources safely once
            if (!source1Ref.current && audio1Ref.current) {
                source1Ref.current = audioContext.createMediaElementSource(audio1Ref.current)
            }
            if (!source2Ref.current && audio2Ref.current) {
                source2Ref.current = audioContext.createMediaElementSource(audio2Ref.current)
            }

            const source1 = source1Ref.current
            const source2 = source2Ref.current

            // 1. Equalizer Filters
            const frequencies = [60, 230, 910, 4000, 14000]
            const filters = frequencies.map((freq, i) => {
                const filter = audioContext.createBiquadFilter()
                filter.frequency.value = freq
                if (freq === 60) {
                    filter.type = 'lowshelf'
                } else if (freq === 14000) {
                    filter.type = 'highshelf'
                } else {
                    filter.type = 'peaking'
                    filter.Q.value = 1.0
                }
                filter.gain.value = eqGains[i] || 0
                return filter
            })
            eqFiltersRef.current = filters

            // Create separate gain nodes for crossfading
            if (!gainNode1Ref.current) {
                gainNode1Ref.current = audioContext.createGain()
            }
            if (!gainNode2Ref.current) {
                gainNode2Ref.current = audioContext.createGain()
            }
            // Set initial volume
            gainNode1Ref.current.gain.value = activeAudioIndex === 1 ? state.volume : 0.0
            gainNode2Ref.current.gain.value = activeAudioIndex === 2 ? state.volume : 0.0

            if (source1) {
                try { source1.disconnect() } catch (e) {}
                source1.connect(gainNode1Ref.current)
                gainNode1Ref.current.connect(filters[0])
            }
            if (source2) {
                try { source2.disconnect() } catch (e) {}
                source2.connect(gainNode2Ref.current)
                gainNode2Ref.current.connect(filters[0])
            }

            // Connect EQ filters in series (filters[0] -> filters[1] -> ... -> filters[4])
            for (let i = 0; i < filters.length - 1; i++) {
                filters[i].connect(filters[i + 1])
            }

            let currentConnection = filters[filters.length - 1]

            // 2. Vocal Reducer (Karaoke) Setup
            const vrDirectGain = audioContext.createGain()
            const vrProcessedGain = audioContext.createGain()

            const splitter = audioContext.createChannelSplitter(2)
            const leftGain = audioContext.createGain()
            const rightGain = audioContext.createGain()
            const sumGain = audioContext.createGain()
            const merger = audioContext.createChannelMerger(2)

            rightGain.gain.value = -1.0
            sumGain.gain.value = 0.5 // prevent clipping

            currentConnection.connect(vrDirectGain)
            currentConnection.connect(splitter)

            splitter.connect(leftGain, 0)
            splitter.connect(rightGain, 1)
            leftGain.connect(sumGain)
            rightGain.connect(sumGain)
            sumGain.connect(merger, 0, 0)
            sumGain.connect(merger, 0, 1)
            merger.connect(vrProcessedGain)

            vrDirectGain.gain.value = vocalReducerEnabled ? 0.0 : 1.0
            vrProcessedGain.gain.value = vocalReducerEnabled ? 1.4 : 0.0 // slight boost to balance lost elements

            vocalReducerNodeRef.current = { vrDirectGain, vrProcessedGain }

            const vrMixNode = audioContext.createGain()
            vrDirectGain.connect(vrMixNode)
            vrProcessedGain.connect(vrMixNode)

            currentConnection = vrMixNode

            // 3. Spatial Reverb Setup
            const convolver = audioContext.createConvolver()
            const dryGain = audioContext.createGain()
            const wetGain = audioContext.createGain()

            convolverNodeRef.current = convolver
            dryGainRef.current = dryGain
            wetGainRef.current = wetGain

            convolver.buffer = createReverbImpulseResponse(audioContext, reverbType)

            const mixVal = reverbMix
            dryGain.gain.value = reverbEnabled ? (1.0 - mixVal) : 1.0
            wetGain.gain.value = reverbEnabled ? mixVal * 1.5 : 0.0

            currentConnection.connect(dryGain)
            currentConnection.connect(convolver)
            convolver.connect(wetGain)

            const reverbMixNode = audioContext.createGain()
            dryGain.connect(reverbMixNode)
            wetGain.connect(reverbMixNode)

            currentConnection = reverbMixNode

            // Loudness Normalization Gain Stage
            if (!normalizationGainRef.current) {
                normalizationGainRef.current = audioContext.createGain()
            }
            normalizationGainRef.current.gain.value = 1.0

            currentConnection.connect(normalizationGainRef.current)
            normalizationGainRef.current.connect(analyser)
            analyser.connect(audioContext.destination)

            analyserRef.current = analyser
            setAnalyserNode(analyser)
            audioContextRef.current = audioContext
            log.info('✅ Global Audio Analyser successfully initialized with DSP pipeline')
        } catch (err) {
            log.error('❌ Failed to initialize Web Audio Analyser with DSP:', err)
        }
    }, [setAnalyserNode, eqGains, vocalReducerEnabled, reverbEnabled, reverbMix, reverbType])

    // Desktop: if the browser suspends the audio graph while a song should be playing (a background tab,
    // a sleeping output device), wake it up again instead of leaving the song silent.
    useEffect(() => {
        const wake = () => {
            const ctx = audioContextRef.current
            const playing = [audio1Ref.current, audio2Ref.current].some((el) => el && !el.paused && !el.ended)
            if (ctx && ctx.state !== 'running' && ctx.state !== 'closed' && playing) ctx.resume().catch(() => {})
        }
        document.addEventListener('visibilitychange', wake)
        const timer = setInterval(wake, 3000)
        return () => { document.removeEventListener('visibilitychange', wake); clearInterval(timer) }
    }, [])

    const resumeAudioContext = useCallback(async () => {
        if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
            try {
                await audioContextRef.current.resume()
                log.info('🔊 AudioContext resumed successfully')
            } catch (err) {
                log.warn('Failed to resume AudioContext:', err)
            }
        }
    }, [])

    const setEqGain = useCallback((index, gain) => {
        setEqGains(prev => {
            const next = [...prev]
            next[index] = gain
            localStorage.setItem('saafy_dsp_eq_gains', JSON.stringify(next))
            if (eqFiltersRef.current[index]) {
                eqFiltersRef.current[index].gain.value = gain
            }
            return next
        })
    }, [])

    const setEqPreset = useCallback((presetName) => {
        setEqPresetState(presetName)
        localStorage.setItem('saafy_dsp_eq_preset', presetName)

        let gains = [0, 0, 0, 0, 0]
        if (presetName === 'Bass Boost') {
            gains = [6, 4, 0, 0, -2]
        } else if (presetName === 'Vocal Boost') {
            gains = [-2, 0, 5, 4, 1]
        } else if (presetName === 'Acoustic') {
            gains = [4, 1, 2, 3, 2]
        } else if (presetName === 'Treble Boost') {
            gains = [-3, -1, 1, 4, 7]
        } else {
            const custom = customEqPresets.find(p => p.name === presetName)
            if (custom) {
                gains = custom.gains
            }
        }

        setEqGains(gains)
        localStorage.setItem('saafy_dsp_eq_gains', JSON.stringify(gains))

        gains.forEach((gain, i) => {
            if (eqFiltersRef.current[i]) {
                eqFiltersRef.current[i].gain.value = gain
            }
        })
    }, [customEqPresets])

    const toggleReverb = useCallback(() => {
        setReverbEnabled(prev => {
            const next = !prev
            localStorage.setItem('saafy_dsp_reverb_enabled', String(next))
            if (dryGainRef.current && wetGainRef.current) {
                const mixVal = reverbMix
                dryGainRef.current.gain.value = next ? (1.0 - mixVal) : 1.0
                wetGainRef.current.gain.value = next ? mixVal * 1.5 : 0.0
            }
            return next
        })
    }, [reverbMix])

    const setReverbMixValue = useCallback((mixVal) => {
        setReverbMix(mixVal)
        localStorage.setItem('saafy_dsp_reverb_mix', String(mixVal))
        if (dryGainRef.current && wetGainRef.current && reverbEnabled) {
            dryGainRef.current.gain.value = 1.0 - mixVal
            wetGainRef.current.gain.value = mixVal * 1.5
        }
    }, [reverbEnabled])

    const updateReverbType = useCallback((type) => {
        setReverbType(type)
        localStorage.setItem('saafy_dsp_reverb_type', type)
        if (convolverNodeRef.current && audioContextRef.current) {
            const buffer = createReverbImpulseResponse(audioContextRef.current, type)
            convolverNodeRef.current.buffer = buffer
        }
    }, [])

    const toggleVocalReducer = useCallback(() => {
        setVocalReducerEnabled(prev => {
            const next = !prev
            localStorage.setItem('saafy_dsp_vocal_reducer', String(next))
            if (vocalReducerNodeRef.current) {
                const { vrDirectGain, vrProcessedGain } = vocalReducerNodeRef.current
                vrDirectGain.gain.value = next ? 0.0 : 1.0
                vrProcessedGain.gain.value = next ? 1.4 : 0.0
            }
            return next
        })
    }, [])

    const togglePremiumSetting = useCallback((key) => {
        setSettings(prev => {
            const next = { ...prev, [key]: !prev[key] }
            localStorage.setItem('saafy_settings_premium', JSON.stringify(next))
            return next
        })
    }, [])

    // Persist volume, repeat, shuffle and state changes in localStorage
    useEffect(() => {
        try {
            if (state.currentSong) {
                localStorage.setItem('saafy_current_song', JSON.stringify(state.currentSong))
            } else {
                localStorage.removeItem('saafy_current_song')
            }
        } catch { }
    }, [state.currentSong])

    useEffect(() => {
        try {
            localStorage.setItem('saafy_queue', JSON.stringify(state.queue))
        } catch { }
    }, [state.queue])

    useEffect(() => {
        try {
            localStorage.setItem('saafy_volume', String(state.volume))
        } catch { }
    }, [state.volume])

    useEffect(() => {
        try {
            localStorage.setItem('saafy_repeat_mode', state.repeatMode)
        } catch { }
    }, [state.repeatMode])

    useEffect(() => {
        try {
            localStorage.setItem('saafy_shuffle_mode', String(state.shuffleMode))
        } catch { }
    }, [state.shuffleMode])

    // Prime the audio element on mount if a song was persisted
    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.volume = state.volume
            if (state.currentSong) {
                const url = extractAudioUrl(state.currentSong)
                if (url) {
                    audioRef.current.src = url
                    audioRef.current.load()
                }
            }
        }
    }, [])

    const loadListeningHistory = useCallback((userId) => {
        const id = userId || 'guest'
        const key = `listening_history_${id}`
        try {
            const history = encryptedGetItem(key, [])
            setListeningHistory(Array.isArray(history) ? history : [])
        } catch {
            setListeningHistory([])
        }
    }, [setListeningHistory])

    const loadLikedSongs = useCallback(async (userId) => {
        if (!userId || userId === 'guest') {
            setLikedSongIds(new Set())
            setLikedSongs([])
            return
        }
        try {
            const res = await getFavorites(userId)
            if (res.success && Array.isArray(res.favorites)) {
                const ids = new Set(res.favorites.map(fav => String(fav.song.id)))
                setLikedSongIds(ids)
                setLikedSongs(res.favorites.map(fav => ({
                    ...fav.song,
                    title: fav.song.name
                })))
            } else {
                setLikedSongIds(new Set())
                setLikedSongs([])
            }
        } catch (err) {
            log.error('Failed to load liked songs:', err)
            setLikedSongIds(new Set())
            setLikedSongs([])
        }
    }, [])

    const loadCloudSettingsAndHistory = useCallback(async (userId) => {
        if (!userId || userId === 'guest') {
            loadListeningHistory(userId)
            return
        }

        // Fetch DB-backed history
        try {
            const historyRes = await getListeningHistoryFromDb(userId)
            if (historyRes.success && Array.isArray(historyRes.history)) {
                setListeningHistory(historyRes.history)
                encryptedSetItem(`listening_history_${userId}`, historyRes.history)
            } else {
                loadListeningHistory(userId)
            }
        } catch (err) {
            log.warn('Failed to load DB listening history, using fallback:', err)
            loadListeningHistory(userId)
        }

        // Fetch DB-backed settings
        try {
            const settingsRes = await getCloudSettings(userId)
            if (settingsRes.success) {
                const cloudSettings = settingsRes.settings || {}
                const cloudPresets = settingsRes.customEqPresets || []

                if (cloudPresets.length > 0) {
                    setCustomEqPresets(cloudPresets)
                    localStorage.setItem('saafy_dsp_custom_eq_presets', JSON.stringify(cloudPresets))
                }

                // Apply equalizer gains
                if (Array.isArray(cloudSettings.eqGains)) {
                    setEqGains(cloudSettings.eqGains)
                    localStorage.setItem('saafy_dsp_eq_gains', JSON.stringify(cloudSettings.eqGains))
                    cloudSettings.eqGains.forEach((gain, i) => {
                        if (eqFiltersRef.current[i]) {
                            eqFiltersRef.current[i].gain.value = gain
                        }
                    })
                }

                // Apply equalizer preset name
                if (cloudSettings.eqPreset) {
                    setEqPresetState(cloudSettings.eqPreset)
                    localStorage.setItem('saafy_dsp_eq_preset', cloudSettings.eqPreset)
                }

                // Apply vocal reducer
                if (cloudSettings.vocalReducerEnabled !== undefined) {
                    setVocalReducerEnabled(cloudSettings.vocalReducerEnabled)
                    localStorage.setItem('saafy_dsp_vocal_reducer', String(cloudSettings.vocalReducerEnabled))
                }

                // Apply reverb configurations
                if (cloudSettings.reverbEnabled !== undefined) {
                    setReverbEnabled(cloudSettings.reverbEnabled)
                    localStorage.setItem('saafy_dsp_reverb_enabled', String(cloudSettings.reverbEnabled))
                }
                if (cloudSettings.reverbMix !== undefined) {
                    setReverbMix(cloudSettings.reverbMix)
                    localStorage.setItem('saafy_dsp_reverb_mix', String(cloudSettings.reverbMix))
                }
                if (cloudSettings.reverbType) {
                    setReverbType(cloudSettings.reverbType)
                    localStorage.setItem('saafy_dsp_reverb_type', cloudSettings.reverbType)
                }

                // Apply premium settings
                if (cloudSettings.settings) {
                    setSettings(cloudSettings.settings)
                    localStorage.setItem('saafy_settings_premium', JSON.stringify(cloudSettings.settings))
                }

                // Apply crossfade
                if (cloudSettings.crossfadeTime !== undefined) {
                    setCrossfadeTime(cloudSettings.crossfadeTime)
                    localStorage.setItem('saafy_settings_crossfade', String(cloudSettings.crossfadeTime))
                }
            }
        } catch (err) {
            log.warn('Failed to load cloud settings:', err)
        }
    }, [loadListeningHistory])

    const syncSettingsToCloud = useCallback(async (forcedUser, forcedSettings, forcedPresets) => {
        const user = forcedUser || encryptedGetItem('saafy_user', null)
        if (!user) return

        const userId = user.id || user._id
        const currentSettings = forcedSettings || {
            vocalReducerEnabled,
            eqPreset,
            eqGains,
            reverbEnabled,
            reverbMix,
            reverbType,
            settings,
            crossfadeTime
        }
        const presets = forcedPresets || customEqPresets

        try {
            await syncCloudSettings(userId, currentSettings, presets)
            log.info('Settings synced to Cloud successfully')
        } catch (err) {
            log.warn('Failed to sync settings to Cloud:', err)
        }
    }, [vocalReducerEnabled, eqPreset, eqGains, reverbEnabled, reverbMix, reverbType, settings, crossfadeTime, customEqPresets])

    // Debounced settings sync hook
    useEffect(() => {
        const user = encryptedGetItem('saafy_user', null)
        if (!user) return

        const timer = setTimeout(() => {
            syncSettingsToCloud()
        }, 3000)

        return () => clearTimeout(timer)
    }, [vocalReducerEnabled, eqPreset, eqGains, reverbEnabled, reverbMix, reverbType, settings, crossfadeTime, syncSettingsToCloud])

    const applyLoudnessNormalization = useCallback((songId) => {
        if (!normalizationGainRef.current || !audioContextRef.current) return
        
        if (!settings.loudnessNormalization) {
            normalizationGainRef.current.gain.setValueAtTime(1.0, audioContextRef.current.currentTime)
            return
        }

        const cache = JSON.parse(localStorage.getItem('saafy_loudness_cache') || '{}')
        const cachedGain = cache[songId]
        
        const targetGain = cachedGain !== undefined ? cachedGain : 1.0
        const now = audioContextRef.current.currentTime
        normalizationGainRef.current.gain.linearRampToValueAtTime(targetGain, now + 0.5)
        log.info(`[LOUDNESS] Applied normalization gain: ${targetGain} for song ${songId}`)
    }, [settings.loudnessNormalization])

    const toggleLikeSong = useCallback(async (song) => {
        const user = encryptedGetItem('saafy_user', null)
        if (!user) {
            toast.warning('Please sign in to like songs')
            return
        }

        const userId = user.id || user._id
        const songId = String(song.id)
        const isCurrentlyLiked = likedSongIds.has(songId)

        try {
            if (isCurrentlyLiked) {
                const res = await removeFavorite(userId, songId)
                if (res.success) {
                    setLikedSongIds(prev => {
                        const next = new Set(prev)
                        next.delete(songId)
                        return next
                    })
                    setLikedSongs(prev => prev.filter(s => String(s.id) !== songId))
                    toast.success('Removed from Liked Songs')
                } else {
                    toast.error(res.error || 'Failed to remove from Liked Songs')
                }
            } else {
                const res = await addFavorite(userId, song)
                if (res.success) {
                    const cleanSong = {
                        id: String(song.id),
                        name: song.name || song.title,
                        title: song.name || song.title,
                        primaryArtists: song.primaryArtists || '',
                        image: (typeof song.image === 'string' && song.image) || song.image?.[2]?.link || song.image?.[2]?.url ||
                               song.image?.[1]?.link || song.image?.[1]?.url ||
                               song.image?.[0]?.link || song.image?.[0]?.url ||
                               song.image || song.imageUrl || '',
                        duration: Number(song.duration) || 0,
                        album: song.album?.name || song.album || ''
                    }
                    setLikedSongIds(prev => {
                        const next = new Set(prev)
                        next.add(songId)
                        return next
                    })
                    setLikedSongs(prev => [cleanSong, ...prev])
                    toast.success('Added to Liked Songs')
                } else {
                    toast.error(res.error || 'Failed to add to Liked Songs')
                }
            }
        } catch (err) {
            log.error('Failed to toggle like:', err)
            toast.error('An error occurred while updating Liked Songs')
        }
    }, [likedSongIds, toast])

    useEffect(() => {
        const user = encryptedGetItem('saafy_user', null)
        const userId = user ? (user.id || user._id) : 'guest'
        loadCloudSettingsAndHistory(userId)
        loadLikedSongs(userId)
    }, [loadLikedSongs, loadCloudSettingsAndHistory])

    useEffect(() => {
        const song = state.currentSong
        if (!song) {
            setDominantColor(null)
            return
        }

        const imageUrl = song.image?.[2]?.link || song.image?.[2]?.url ||
            song.image?.[1]?.link || song.image?.[1]?.url ||
            song.image?.[0]?.link || song.image?.[0]?.url ||
            song.imageUrl || ''

        if (!imageUrl) {
            setDominantColor(null)
            return
        }

        let active = true
        extractDominantColor(imageUrl).then(color => {
            if (active) {
                setDominantColor(color)
            }
        })

        return () => {
            active = false
        }
    }, [state.currentSong])

    useEffect(() => {
        if (settings.dynamicAccent && dominantColor) {
            const adjusted = adjustColorForTheme(dominantColor, isDark)
            const hex = adjusted?.hex || dominantColor.hex
            const rgba = (alpha) => adjusted?.rgba(alpha) || dominantColor.rgba(alpha)

            document.documentElement.style.setProperty('--color-accent', hex)
            document.documentElement.style.setProperty('--color-accent-hover', rgba(0.85))
            document.documentElement.style.setProperty('--color-accent-active', rgba(0.70))
            document.documentElement.style.setProperty('--color-accent-subtle', rgba(0.12))
            document.documentElement.style.setProperty('--color-accent-border', rgba(0.22))
        } else {
            document.documentElement.style.removeProperty('--color-accent')
            document.documentElement.style.removeProperty('--color-accent-hover')
            document.documentElement.style.removeProperty('--color-accent-active')
            document.documentElement.style.removeProperty('--color-accent-subtle')
            document.documentElement.style.removeProperty('--color-accent-border')
        }

        return () => {
            document.documentElement.style.removeProperty('--color-accent')
            document.documentElement.style.removeProperty('--color-accent-hover')
            document.documentElement.style.removeProperty('--color-accent-active')
            document.documentElement.style.removeProperty('--color-accent-subtle')
            document.documentElement.style.removeProperty('--color-accent-border')
        }
    }, [dominantColor, settings.dynamicAccent, isDark])


    /**
     * Normalize song image to consistent array format
     */
    function normalizeImageForSong(song) {
        if (!song) return song
        try {
            let imgs = song.image

            if (!imgs && song.imageUrl) {
                imgs = [{ link: song.imageUrl }, { link: song.imageUrl }, { link: song.imageUrl, url: song.imageUrl }]
            }

            if (typeof imgs === 'string') {
                imgs = [{ link: imgs }, { link: imgs }, { link: imgs, url: imgs }]
            }

            if (Array.isArray(imgs)) {
                const normalized = imgs.slice(0, 3).map((it) => {
                    if (!it) return { link: '' }
                    if (typeof it === 'string') return { link: it }
                    return { link: it.link || it.url || '', url: it.url || it.link || '' }
                })
                while (normalized.length < 3) {
                    normalized.push({ link: normalized[normalized.length - 1]?.link || '' })
                }
                song.image = normalized
            } else if (!song.image && song.imageUrl) {
                song.image = [{ link: song.imageUrl }, { link: song.imageUrl }, { link: song.imageUrl, url: song.imageUrl }]
            }
        } catch {
            // Silent fail - image normalization is non-critical
        }
        return song
    }

    /**
     * Extract best audio URL from song object
     */
    function extractAudioUrl(song) {
        if (!song) return null

        let rawUrl = null

        // Try downloadUrl array (highest quality select)
        if (song.downloadUrl && Array.isArray(song.downloadUrl) && song.downloadUrl.length > 0) {
            let highestItem = song.downloadUrl[0]
            let highestBitrate = 0
            for (const item of song.downloadUrl) {
                const qualityStr = item.quality || ''
                const match = qualityStr.match(/(\d+)/)
                if (match) {
                    const bitrate = parseInt(match[1], 10)
                    if (bitrate > highestBitrate) {
                        highestBitrate = bitrate
                        highestItem = item
                    }
                }
            }
            rawUrl = highestItem?.url || highestItem?.link || null
        }

        if (!rawUrl) {
            // Fallback chain
            rawUrl = song.download_url || song.streamUrl || song.url || song.previewUrl || null
        }

        return rawUrl
    }

    const promoteSongToFront = (queue, song) => {
        if (!song?.id) return queue
        const rest = queue.filter((item) => item?.id !== song.id)
        return [song, ...rest]
    }

    const appendUnique = (queue, songs) => {
        const ids = new Set(queue.map((s) => s?.id))
        const uniqueAdds = songs.filter((s) => s?.id && !ids.has(s.id))
        return [...queue, ...uniqueAdds]
    }

    const extendQueueIfNeeded = async () => {
        if (autoQueueingRef.current) return
        if (state.queue.length >= 2) return

        autoQueueingRef.current = true

        try {
            let tracksToAppend = []

            if ((settings.smartAutoplay || settings.songRadioAutoplay) && state.currentSong?.id) {
                log.info('🧠 Smart Autoplay / Song Radio: Fetching recommendations for song:', state.currentSong.id)
                const response = await getRecommendations(state.currentSong.id, 10)
                if (response.success && response.recommendations && response.recommendations.length > 0) {
                    const fullSongs = await Promise.all(
                        response.recommendations.map(async (rec) => {
                            try {
                                const songResponse = await getSong(rec.song_id)
                                if (songResponse.success && songResponse.data) {
                                    return normalizeImageForSong(songResponse.data)
                                }
                            } catch (e) { }
                            return null
                        })
                    )
                    tracksToAppend = fullSongs.filter(song => song !== null)
                    log.info(`🧠 Smart Autoplay / Song Radio resolved ${tracksToAppend.length} recommendations`)
                }
            }

            // Fallback to general mix if no recommendations found and smartAutoplay is enabled
            if (tracksToAppend.length === 0 && settings.smartAutoplay) {
                log.info('🧠 Smart Autoplay: Falling back to general For You Mix')
                const mix = await getForYouMix(12)
                if (mix?.songs?.length) {
                    tracksToAppend = mix.songs.map(normalizeImageForSong)
                }
            }

            if (tracksToAppend.length > 0) {
                dispatch({ type: 'EXTEND_QUEUE', payload: tracksToAppend })
            }
        } catch (error) {
            log.warn('Auto-queue fetch failed:', error?.message || error)
        } finally {
            autoQueueingRef.current = false
        }
    }



    // ============================================================================
    // PLAYLIST ACTIONS
    // ============================================================================

    const loadPlaylists = useCallback(async (userId) => {
        if (!userId) {
            setPlaylists([])
            return
        }
        setPlaylistsLoading(true)
        try {
            const response = await authenticatedFetch(`/api/playlists?userId=${userId}`)
            const data = await response.json()
            if (data.success) {
                setPlaylists(data.playlists)
            }
        } catch (error) {
            log.error('Failed to load playlists:', error)
        } finally {
            setPlaylistsLoading(false)
        }
    }, [setPlaylists, setPlaylistsLoading])

    const createPlaylist = useCallback(async (userId, name, image = null, songs = undefined) => {
        if (!userId || !name) return false
        try {
            const response = await authenticatedFetch('/api/playlists/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, name, image, songs })
            })
            const data = await response.json()
            if (data.success) {
                await loadPlaylists(userId)
                return data.playlist
            }
            return false
        } catch (error) {
            log.error('Failed to create playlist:', error)
            return false
        }
    }, [loadPlaylists])

    const updatePlaylist = useCallback(async (userId, playlistId, name, image = null, extra = {}) => {
        if (playlistId === 'liked-songs-playlist-id') return false
        if (!userId || !playlistId) return false
        try {
            const response = await authenticatedFetch('/api/playlists/update', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, playlistId, name, image, ...extra })
            })
            const data = await response.json()
            if (data.success) {
                await loadPlaylists(userId)
                return data.playlist
            }
            return false
        } catch (error) {
            log.error('Failed to update playlist:', error)
            return false
        }
    }, [loadPlaylists])

    const deletePlaylist = useCallback(async (userId, playlistId) => {
        if (playlistId === 'liked-songs-playlist-id') return false
        if (!userId || !playlistId) return false
        try {
            const response = await authenticatedFetch('/api/playlists/delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, playlistId })
            })
            const data = await response.json()
            if (data.success) {
                await loadPlaylists(userId)
                return true
            }
            return false
        } catch (error) {
            log.error('Failed to delete playlist:', error)
            return false
        }
    }, [loadPlaylists])

    const addSongToPlaylist = useCallback(async (userId, playlistId, song) => {
        if (playlistId === 'liked-songs-playlist-id') return { success: false, error: 'Cannot add directly to Liked Songs' }
        if (!userId || !playlistId || !song) return { success: false, error: 'Missing parameters' }
        try {
            const response = await authenticatedFetch('/api/playlists/add-song', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, playlistId, song })
            })
            const data = await response.json()
            if (data.success) {
                await loadPlaylists(userId)
                return { success: true, playlist: data.playlist }
            }
            return { success: false, error: data.error || 'Failed to add song' }
        } catch (error) {
            log.error('Failed to add song to playlist:', error)
            return { success: false, error: 'Network error occurred' }
        }
    }, [loadPlaylists])

    const removeSongFromPlaylist = useCallback(async (userId, playlistId, songId) => {
        if (!userId || !playlistId || !songId) return false
        if (playlistId === 'liked-songs-playlist-id') {
            try {
                const res = await removeFavorite(userId, songId)
                if (res.success) {
                    setLikedSongIds(prev => {
                        const next = new Set(prev)
                        next.delete(songId)
                        return next
                    })
                    setLikedSongs(prev => prev.filter(s => String(s.id) !== songId))
                    return true
                }
                return false
            } catch (err) {
                log.error('Failed to remove song from liked songs:', err)
                return false
            }
        }
        try {
            const response = await authenticatedFetch('/api/playlists/remove-song', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, playlistId, songId })
            })
            const data = await response.json()
            if (data.success) {
                await loadPlaylists(userId)
                return true
            }
            return false
        } catch (error) {
            log.error('Failed to remove song from playlist:', error)
            return false
        }
    }, [loadPlaylists])

    const importSpotifyPlaylist = useCallback(async (userId, playlistUrl) => {
        if (!userId || !playlistUrl) return { success: false, error: 'User ID and Playlist URL are required' }
        try {
            const response = await authenticatedFetch('/api/playlists/import-spotify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, playlistUrl })
            })
            const data = await response.json()
            if (data.success) {
                await loadPlaylists(userId)
                return { success: true, playlist: data.playlist }
            }
            return { success: false, error: data.error || 'Failed to import playlist' }
        } catch (error) {
            log.error('Failed to import Spotify playlist:', error)
            return { success: false, error: 'Network error occurred' }
        }
    }, [loadPlaylists])

    // ============================================================================
    // AUDIO EVENT HANDLERS
    // ============================================================================

    const resolveSongDetails = useCallback(async (song) => {
        if (!song) return null

        // Check offline cache first
        try {
            const cachedSong = await getCachedSong(song.id)
            if (cachedSong) {
                let audioUrl = null
                if (cachedSong.audioData) {
                    audioUrl = cachedSong.audioData
                } else if (cachedSong.audioBlob) {
                    audioUrl = URL.createObjectURL(cachedSong.audioBlob)
                }

                if (audioUrl) {
                    log.info('Resolved song from offline cache:', song.id)
                    return {
                        ...song,
                        name: song.name || cachedSong.name,
                        primaryArtists: song.primaryArtists || cachedSong.artist,
                        image: song.image || cachedSong.image,
                        url: audioUrl,
                        isOfflineCached: true
                    }
                }
            }
        } catch (cacheErr) {
            log.warn('Offline cache resolve failed:', cacheErr)
        }

        // If it already has an audio URL, return it directly
        if (extractAudioUrl(song)) {
            return song
        }

        log.info('Lazy resolving song details for:', song.id || song.name)

        try {
            let resolved = null

            // 1. If it's a standard JioSaavn ID (doesn't start with spotify:)
            if (song.id && typeof song.id === 'string' && !song.id.startsWith('spotify:')) {
                const response = await getSong(song.id)
                if (response.success && response.data) {
                    resolved = response.data
                }
            }

            // 2. If it's a Spotify ID or JioSaavn lookup failed, search fallback
            if (!resolved) {
                const searchTitle = song.name || song.title || ''
                const searchArtist = song.primaryArtists || ''
                if (searchTitle) {
                    const searchResult = await searchSongs(`${searchTitle} ${searchArtist}`, 0, 1)
                    if (searchResult.success && searchResult.data?.results?.[0]) {
                        resolved = searchResult.data.results[0]
                    }
                }
            }

            if (resolved) {
                // Keep the original ID to ensure correct queue and playback states match
                return {
                    ...resolved,
                    id: song.id // preserve the playlist's original ID (spotify:xxx or other)
                }
            }
        } catch (err) {
            log.warn('Failed to resolve song details:', err)
        }

        return song // fallback to the original song object
    }, [])

    /**
     * Fetch recommendations for a given song
     */
    const fetchRecommendations = useCallback(async (songId) => {
        if (!songId) return

        setRecommendationsLoading(true)
        setCurrentRecommendedSongId(songId)

        try {
            log.info('Fetching recommendations for song:', songId)
            const response = await getRecommendations(songId, 10)

            if (response.success && response.recommendations) {
                log.info(`Fetching full details for ${response.recommendations.length} recommendations`)

                // Fetch full song details for each recommendation
                const fullSongs = await Promise.all(
                    response.recommendations.map(async (rec) => {
                        try {
                            const songResponse = await getSong(rec.song_id)
                            if (songResponse.success && songResponse.data) {
                                // Normalize image format and add recommendation score
                                const normalizedSong = normalizeImageForSong(songResponse.data)
                                return {
                                    ...normalizedSong,
                                    recommendationScore: rec.score
                                }
                            }
                            return null
                        } catch (error) {
                            log.warn('Failed to fetch song:', rec.song_id, error)
                            return null
                        }
                    })
                )

                // Filter out any failed fetches and ensure all have proper image format
                const validSongs = fullSongs.filter(song => song !== null)

                // Double-check image quality - log any issues
                validSongs.forEach(song => {
                    if (!song.image?.[2]?.link) {
                        log.warn('Recommendation missing high-quality image:', song.name, song.id)
                    }
                })

                if (validSongs.length > 0) {
                    setRecommendations(validSongs)
                    log.info(`Loaded ${validSongs.length} full recommendations with images`)
                } else {
                    log.info('No valid recommendations found, keeping discovery mode')
                    setRecommendations([])
                }
            } else {
                // Silently handle - song not in recommendations DB is normal
                log.info('Song not in recommendations database, keeping discovery content')
                setRecommendations([])
            }
        } catch (error) {
            log.info('Recommendations unavailable, showing discovery content')
            setRecommendations([])
        } finally {
            setRecommendationsLoading(false)
        }
    }, [setRecommendationsLoading, setCurrentRecommendedSongId, setRecommendations])

    /**
     * Handle song playback - add to recommender & fetch recommendations
     * This runs EVERY time a song is played, regardless of session history
     */
    const handleSongPlayback = useCallback(async (song) => {
        if (!song?.id) return

        // Apply loudness normalization
        applyLoudnessNormalization(song.id)

        // Add song to user-specific listening history in localStorage and state
        try {
            const user = encryptedGetItem('saafy_user', null)
            const userId = user ? (user.id || user._id) : 'guest'
            const key = `listening_history_${userId}`

            let history = []
            try {
                const existing = encryptedGetItem(key, [])
                history = Array.isArray(existing) ? existing : []
            } catch (err) {
                log.warn('Failed to read listening history from storage:', err)
            }

            // Normalize song format for history
            const songWithTime = {
                id: String(song.id),
                name: song.name || song.title || 'Unknown',
                title: song.title || song.name || 'Unknown',
                primaryArtists: song.primaryArtists || 'Unknown Artist',
                image: song.image,
                duration: Number(song.duration) || 0,
                album: song.album || {},
                playedAt: Date.now()
            }

            const filtered = history.filter(s => String(s.id) !== String(song.id))
            const updated = [songWithTime, ...filtered].slice(0, 10)
            encryptedSetItem(key, updated)
            setListeningHistory(updated)
        } catch (storageErr) {
            log.error('Failed to save to listening history in PlayerContext:', storageErr)
        }

        log.info('🎵 Processing song playback:', song.name || song.title, `(${song.id})`)

        // Add to session storage tracking array
        const sessionSongs = addToSessionPlayedSongs(song.id)
        log.info('📝 Session songs count:', sessionSongs.length)
        log.info('📝 All session song IDs:', sessionSongs)

        // ALWAYS add song to recommender backend (every play, not just first time)
        // Note: This is non-blocking - if it fails, recommendations will still work
        try {
            const songName = song.name || song.title || ''
            // Get first artist if multiple artists are listed
            let artist = song.primaryArtists || ''
            if (!artist && song.artists?.[0]?.name) {
                artist = song.artists[0].name
            }
            // If multiple artists, take the first one
            if (artist.includes(',')) {
                artist = artist.split(',')[0].trim()
            }

            if (songName && artist) {
                log.info('📤 Adding to recommender DB:', songName, 'by', artist)
                const result = await addSongToRecommender(songName, artist)
                if (result.success) {
                    log.info('✅ Successfully added to recommender DB:', result.data)
                } else {
                    log.warn('⚠️ Failed to add to recommender (non-critical):', result.error)
                    if (result.status === 404) {
                        log.warn('💡 Tip: The /add-song endpoint may not be deployed yet. Check your HuggingFace space.')
                    }
                }
            } else {
                log.warn('⚠️ Missing song name or artist:', { songName, artist, song })
            }
        } catch (error) {
            log.error('❌ Error adding song to recommender (non-critical):', error)
        }

        // Auto-cache this song in the background for offline playback
        const audioUrl = song.url || extractAudioUrl(song)
        if (navigator.onLine && audioUrl && !audioUrl.startsWith('data:') && !audioUrl.startsWith('blob:')) {
            const songToCache = {
                ...song,
                url: audioUrl
            }
            log.info('📥 Auto-caching song in the background:', song.name || song.title)
            cacheSong(songToCache).then(success => {
                if (success) {
                    log.info('✅ Song successfully auto-cached:', song.name || song.title)
                } else {
                    log.warn('⚠️ Auto-caching failed for:', song.name || song.title)
                }
            }).catch(cacheError => {
                log.error('❌ Auto-caching error:', cacheError)
            })
        }

        // Fetch recommendations for this song
        log.info('🔍 Fetching recommendations for:', song.id)
        await fetchRecommendations(song.id)
    }, [setListeningHistory, fetchRecommendations])

    // Cross-Device Session Sync Function
    const syncActiveSession = useCallback(async () => {
        const user = encryptedGetItem('saafy_user', null)
        if (!user) return

        const userId = user.id || user._id
        const currentSong = state.currentSong
        const audio = activeAudioIndex === 1 ? audio1Ref.current : audio2Ref.current
        const progressSeconds = audio ? audio.currentTime : 0
        const isPlaying = state.isPlaying
        const queue = state.queue

        try {
            await syncSession(userId, currentSong, progressSeconds, isPlaying, queue)
        } catch (err) {
            log.warn('Failed to sync session:', err)
        }
    }, [state.currentSong, state.isPlaying, state.queue, activeAudioIndex])

    // Periodic sync every 5 seconds when playing
    useEffect(() => {
        if (!state.isPlaying || !state.currentSong) return

        const interval = setInterval(() => {
            syncActiveSession()
        }, 5000)

        return () => clearInterval(interval)
    }, [state.isPlaying, state.currentSong, syncActiveSession])

    // Immediate sync on play/pause or song changes
    useEffect(() => {
        syncActiveSession()
    }, [state.isPlaying, state.currentSong, syncActiveSession])

    // Log play instance for listening analytics
    const logPlay = useCallback(async () => {
        const user = encryptedGetItem('saafy_user', null)
        if (!user || !state.currentSong) return

        const userId = user.id || user._id
        const songId = state.currentSong.id
        const songName = state.currentSong.name || state.currentSong.title
        const artistName = state.currentSong.primaryArtists || 'Unknown Artist'
        const duration = state.currentSong.duration || 0

        try {
            await trackPlay(userId, songId, songName, artistName, duration, state.currentSong)
            log.info('Play logged for analytics successfully')
        } catch (err) {
            log.warn('Failed to log play for analytics:', err)
        }
    }, [state.currentSong])

    // Programmatic gapless preloading and linear crossfading
    const triggerCrossfade = useCallback(async () => {
        if (state.queue.length === 0) return

        const nextSongRaw = state.queue[0]
        log.info('Crossfade triggered - preloading next song:', nextSongRaw.name || nextSongRaw.title)

        try {
            const nextSong = await resolveSongDetails(nextSongRaw)
            const nextUrl = extractAudioUrl(nextSong)
            if (!nextUrl) {
                log.warn('Crossfade: No audio URL found for next song, skipping crossfade')
                return
            }

            const standbyAudio = activeAudioIndex === 1 ? audio2Ref.current : audio1Ref.current
            const activeAudio = activeAudioIndex === 1 ? audio1Ref.current : audio2Ref.current
            if (!standbyAudio || !activeAudio) return

            // Stop any active crossfade intervals/timeouts
            if (crossfadeIntervalRef.current) {
                clearTimeout(crossfadeIntervalRef.current)
                clearInterval(crossfadeIntervalRef.current)
            }

            const activeGainNode = activeAudioIndex === 1 ? gainNode1Ref.current : gainNode2Ref.current
            const standbyGainNode = activeAudioIndex === 1 ? gainNode2Ref.current : gainNode1Ref.current

            standbyAudio.crossOrigin = 'anonymous'
            standbyAudio.preload = 'auto'
            standbyAudio.src = nextUrl
            standbyAudio.load()

            if (activeGainNode && standbyGainNode && audioContextRef.current) {
                const now = audioContextRef.current.currentTime
                const duration = crossfadeTime > 0 ? crossfadeTime : 0.05 // quick transition if crossfade is 0

                // Standby ramps up from 0 to target volume
                standbyGainNode.gain.setValueAtTime(0, now)
                standbyGainNode.gain.linearRampToValueAtTime(state.volume, now + duration)

                // Active ramps down from current volume to 0
                activeGainNode.gain.setValueAtTime(state.volume, now)
                activeGainNode.gain.linearRampToValueAtTime(0, now + duration)
                
                // Let elements run at full volume since GainNodes scale them
                activeAudio.volume = 1.0
                standbyAudio.volume = 1.0
                
                await standbyAudio.play()

                // Toggle active audio index immediately to shift focus and controls to the new track
                setActiveAudioIndex(prev => prev === 1 ? 2 : 1)

                // Update queue state and active track pointers
                dispatch({ type: 'PLAY_NEXT' })
                dispatch({ type: 'UPDATE_CURRENT_SONG', payload: normalizeImageForSong(nextSong) })
                handleSongPlayback(normalizeImageForSong(nextSong))

                crossfadeIntervalRef.current = setTimeout(() => {
                    activeAudio.pause()
                    activeAudio.currentTime = 0
                    crossfadeTriggeredRef.current = false
                    crossfadeIntervalRef.current = null
                }, duration * 1000)
            } else {
                // Fallback to media element volume setting if Web Audio is not fully initialized
                standbyAudio.volume = 0
                await standbyAudio.play()

                setActiveAudioIndex(prev => prev === 1 ? 2 : 1)

                dispatch({ type: 'PLAY_NEXT' })
                dispatch({ type: 'UPDATE_CURRENT_SONG', payload: normalizeImageForSong(nextSong) })
                handleSongPlayback(normalizeImageForSong(nextSong))

                const durationMs = (crossfadeTime || 0.05) * 1000
                const steps = 30
                const stepTime = durationMs / steps
                let step = 0

                crossfadeIntervalRef.current = setInterval(() => {
                    step++
                    const ratio = step / steps
                    activeAudio.volume = state.volume * (1 - ratio)
                    standbyAudio.volume = state.volume * ratio

                    if (step >= steps) {
                        clearInterval(crossfadeIntervalRef.current)
                        crossfadeIntervalRef.current = null
                        activeAudio.pause()
                        activeAudio.currentTime = 0
                        crossfadeTriggeredRef.current = false
                    }
                }, stepTime)
            }

        } catch (err) {
            log.error('Failed to trigger crossfade:', err)
            crossfadeTriggeredRef.current = false
        }
    }, [state.queue, state.volume, activeAudioIndex, crossfadeTime, resolveSongDetails, handleSongPlayback])

    useEffect(() => {
        const audio1 = audio1Ref.current
        const audio2 = audio2Ref.current
        if (!audio1 || !audio2) return

        const handleTimeUpdate = (e) => {
            const audio = e.target
            const currentActiveAudio = activeAudioIndex === 1 ? audio1 : audio2
            if (audio === currentActiveAudio) {
                dispatch({ type: 'SET_PROGRESS', payload: audio.currentTime })

                // Loudness analysis in the first 15 seconds
                if (settings.loudnessNormalization && 
                    state.currentSong?.id && 
                    audio.currentTime > 1 && 
                    audio.currentTime < 16 && 
                    analyserRef.current) {
                    
                    const songId = state.currentSong.id
                    if (loudnessSamplesRef.current.lastCalculatedSongId !== songId) {
                        loudnessSamplesRef.current = { sumSq: 0, count: 0, lastCalculatedSongId: songId }
                    }

                    const bufferLength = analyserRef.current.fftSize
                    const dataArray = new Uint8Array(bufferLength)
                    analyserRef.current.getByteTimeDomainData(dataArray)

                    let sum = 0
                    for (let i = 0; i < bufferLength; i++) {
                        const val = (dataArray[i] - 128) / 128
                        sum += val * val
                    }
                    const rms = Math.sqrt(sum / bufferLength)
                    loudnessSamplesRef.current.sumSq += rms
                    loudnessSamplesRef.current.count++

                    if (loudnessSamplesRef.current.count === 40) {
                        const avgRms = loudnessSamplesRef.current.sumSq / loudnessSamplesRef.current.count
                        if (avgRms > 0.01) {
                            const targetRms = 0.15
                            const rawAdjustment = targetRms / avgRms
                            const adjustment = Math.max(0.5, Math.min(1.8, rawAdjustment))

                            const cache = JSON.parse(localStorage.getItem('saafy_loudness_cache') || '{}')
                            cache[songId] = adjustment
                            localStorage.setItem('saafy_loudness_cache', JSON.stringify(cache))
                            
                            log.info(`[LOUDNESS] Computed normalization gain for ${songId}: ${adjustment} (avg RMS: ${avgRms})`)

                            if (normalizationGainRef.current && audioContextRef.current) {
                                const now = audioContextRef.current.currentTime
                                normalizationGainRef.current.gain.linearRampToValueAtTime(adjustment, now + 1.0)
                            }
                        }
                    }
                }

                // Trigger crossfade check
                if (crossfadeTime > 0 &&
                    audio.duration &&
                    audio.currentTime >= audio.duration - crossfadeTime &&
                    !crossfadeTriggeredRef.current &&
                    state.queue.length > 0) {

                    crossfadeTriggeredRef.current = true
                    triggerCrossfade()
                }

                // Log play analytics if 30 seconds completed
                if (audio.currentTime >= 30 && !playLoggedRef.current) {
                    playLoggedRef.current = true
                    logPlay()
                }
            }
        }

        const handleLoadedMetadata = (e) => {
            const audio = e.target
            const currentActiveAudio = activeAudioIndex === 1 ? audio1 : audio2
            if (audio === currentActiveAudio) {
                dispatch({ type: 'SET_DURATION', payload: audio.duration })
            }
        }

        const handleEnded = (e) => {
            const audio = e.target
            const currentActiveAudio = activeAudioIndex === 1 ? audio1 : audio2
            if (audio === currentActiveAudio) {
                if (sleepTimerTypeRef.current === 'track-end') {
                    audio.pause()
                    dispatch({ type: 'SET_PLAYING', payload: false })
                    setSleepTimerType(null)
                    setSleepTimerTimeLeft(null)
                    toast.show('Sleep Timer', 'Playback paused at the end of the track.', 'info')
                } else {
                    handleNextRef.current?.()
                }
            }
        }

        const handleError = (e) => {
            const audio = e.target
            const currentActiveAudio = activeAudioIndex === 1 ? audio1 : audio2
            if (audio === currentActiveAudio) {
                log.error('Audio element error:', e)
                dispatch({ type: 'SET_ERROR', payload: 'Failed to play audio' })
            }
        }

        audio1.addEventListener('timeupdate', handleTimeUpdate)
        audio1.addEventListener('loadedmetadata', handleLoadedMetadata)
        audio1.addEventListener('ended', handleEnded)
        audio1.addEventListener('error', handleError)

        audio2.addEventListener('timeupdate', handleTimeUpdate)
        audio2.addEventListener('loadedmetadata', handleLoadedMetadata)
        audio2.addEventListener('ended', handleEnded)
        audio2.addEventListener('error', handleError)

        return () => {
            audio1.removeEventListener('timeupdate', handleTimeUpdate)
            audio1.removeEventListener('loadedmetadata', handleLoadedMetadata)
            audio1.removeEventListener('ended', handleEnded)
            audio1.removeEventListener('error', handleError)

            audio2.removeEventListener('timeupdate', handleTimeUpdate)
            audio2.removeEventListener('loadedmetadata', handleLoadedMetadata)
            audio2.removeEventListener('ended', handleEnded)
            audio2.removeEventListener('error', handleError)
        }
    }, [activeAudioIndex, crossfadeTime, state.queue, triggerCrossfade, logPlay, settings.loudnessNormalization])

    // ============================================================================
    // UPDATE PAGE TITLE WITH CURRENT SONG
    // ============================================================================

    useEffect(() => {
        const defaultTitle = 'Saafy - Music Experience'

        if (state.currentSong && state.isPlaying) {
            const songName = state.currentSong.name || state.currentSong.title || 'Unknown Song'
            const artist = state.currentSong.primaryArtists || 'Unknown Artist'
            document.title = `${songName} - ${artist}`
        } else if (state.currentSong) {
            const songName = state.currentSong.name || state.currentSong.title || 'Unknown Song'
            document.title = `${songName} (Paused) - Saafy`
        } else {
            document.title = defaultTitle
        }

        return () => {
            document.title = defaultTitle
        }
    }, [state.currentSong, state.isPlaying])



    // ============================================================================
    // DYNAMIC FAVICON BASED ON PLAYING SONG
    // ============================================================================

    useEffect(() => {
        const faviconLink = document.querySelector("link[rel*='icon']")
        if (faviconLink && !defaultFaviconRef.current) {
            defaultFaviconRef.current = faviconLink.getAttribute('href') || '/logo.svg'
            defaultFaviconTypeRef.current = faviconLink.getAttribute('type') || 'image/svg+xml'
        }
    }, [])

    useEffect(() => {
        const faviconLink = document.querySelector("link[rel*='icon']")
        if (!faviconLink) return

        let active = true

        if (state.currentSong) {
            const imageUrl = state.currentSong.image?.[0]?.link ||
                state.currentSong.image?.[1]?.link ||
                state.currentSong.image?.[2]?.link ||
                state.currentSong.imageUrl || ''

            if (imageUrl) {
                const img = new Image()
                img.src = imageUrl
                img.onload = () => {
                    if (active) {
                        faviconLink.setAttribute('href', imageUrl)
                        faviconLink.setAttribute('type', 'image/jpeg')
                    }
                }
                img.onerror = () => {
                    if (active && defaultFaviconRef.current) {
                        faviconLink.setAttribute('href', defaultFaviconRef.current)
                        faviconLink.setAttribute('type', defaultFaviconTypeRef.current || 'image/svg+xml')
                    }
                }
            } else {
                if (defaultFaviconRef.current) {
                    faviconLink.setAttribute('href', defaultFaviconRef.current)
                    faviconLink.setAttribute('type', defaultFaviconTypeRef.current || 'image/svg+xml')
                }
            }
        } else {
            if (defaultFaviconRef.current) {
                faviconLink.setAttribute('href', defaultFaviconRef.current)
                faviconLink.setAttribute('type', defaultFaviconTypeRef.current || 'image/svg+xml')
            }
        }

        return () => {
            active = false
        }
    }, [state.currentSong])

    // ============================================================================
    // RECOMMENDATION SYSTEM
    // ============================================================================




    // ============================================================================
    // PLAYER ACTIONS
    // ============================================================================

    const setVolume = useCallback((volume) => {
        const safeVolume = Math.max(0, Math.min(1, Number(volume) || 0))
        dispatch({ type: 'SET_VOLUME', payload: safeVolume })
        
        const activeGainNode = activeAudioIndex === 1 ? gainNode1Ref.current : gainNode2Ref.current
        if (activeGainNode && audioContextRef.current) {
            activeGainNode.gain.setValueAtTime(safeVolume, audioContextRef.current.currentTime)
            if (audio1Ref.current) audio1Ref.current.volume = 1.0
            if (audio2Ref.current) audio2Ref.current.volume = 1.0
        } else {
            const audio = activeAudioIndex === 1 ? audio1Ref.current : audio2Ref.current
            if (audio) {
                audio.volume = safeVolume
            }
        }
    }, [activeAudioIndex])

    const seekTo = useCallback((time) => {
        const audio = activeAudioIndex === 1 ? audio1Ref.current : audio2Ref.current
        if (audio && !isNaN(time)) {
            audio.currentTime = Math.max(0, Math.min(time, state.duration))
            dispatch({ type: 'SET_PROGRESS', payload: time })
        }
    }, [state.duration, activeAudioIndex])

    const toggleRepeat = useCallback(() => {
        const modes = ['none', 'all', 'one']
        const currentModeIndex = modes.indexOf(state.repeatMode)
        const nextMode = modes[(currentModeIndex + 1) % modes.length]
        dispatch({ type: 'SET_REPEAT_MODE', payload: nextMode })
    }, [state.repeatMode])

    const toggleShuffle = useCallback(() => {
        dispatch({ type: 'TOGGLE_SHUFFLE' })
    }, [])

    const addToQueue = useCallback((song) => {
        if (!song?.id) return
        const normalized = normalizeImageForSong(song)
        dispatch({ type: 'ADD_TO_QUEUE', payload: normalized })
    }, [])

    /** Returns the ids that weren't in the queue before, so the change can be undone. */
    const queueSongs = useCallback((songs, next = false) => {
        const list = songs.filter(s => s?.id).map(normalizeImageForSong)
        const have = new Set((state.queue || []).map(s => s.id))
        dispatch({ type: 'QUEUE_SONGS', payload: { songs: list, next } })
        return list.filter(s => !have.has(s.id)).map(s => s.id)
    }, [state.queue])

    const unqueueSongs = useCallback((ids) => {
        dispatch({ type: 'UNQUEUE_SONGS', payload: ids })
    }, [])

    const removeFromQueue = useCallback((index) => {
        if (typeof index !== 'number' || index < 0) return
        dispatch({ type: 'REMOVE_FROM_QUEUE', payload: index })
    }, [])

    const reorderQueue = useCallback((startIndex, endIndex) => {
        if (typeof startIndex !== 'number' || typeof endIndex !== 'number') return
        dispatch({ type: 'REORDER_QUEUE', payload: { startIndex, endIndex } })
    }, [])

    const clearQueue = useCallback(() => {
        dispatch({ type: 'CLEAR_QUEUE' })
    }, [])

    const clearError = useCallback(() => {
        dispatch({ type: 'CLEAR_ERROR' })
    }, [])

    const playSong = useCallback(async (song, context = null) => {
        if (!song?.id) {
            log.warn('Invalid song object')
            return
        }

        log.info('Playing:', song.name || song.title)

        try {
            dispatch({ type: 'CLEAR_ERROR' })

            // Lazy resolve details if no audio URL is present
            const songWithUrl = await resolveSongDetails(song)

            const audioUrl = extractAudioUrl(songWithUrl)

            if (!audioUrl) {
                dispatch({ type: 'SET_ERROR', payload: `Cannot play "${songWithUrl.name}" - no audio available` })
                return
            }

            const normalizedSong = normalizeImageForSong(songWithUrl)

            // Update playlist loop songs
            if (context && Array.isArray(context) && context.length > 0) {
                setPlaylistLoopSongs(context)
            } else {
                setPlaylistLoopSongs(null)
            }

            dispatch({
                type: 'PLAY_NOW',
                payload: { song: normalizedSong, context: null }
            })

            // Setup and play audio
            const audio = activeAudioIndex === 1 ? audio1Ref.current : audio2Ref.current
            const standbyAudio = activeAudioIndex === 1 ? audio2Ref.current : audio1Ref.current
            if (audio) {
                // Clear any active crossfade intervals
                if (crossfadeIntervalRef.current) {
                    clearInterval(crossfadeIntervalRef.current)
                    crossfadeIntervalRef.current = null
                }
                crossfadeTriggeredRef.current = false
                playLoggedRef.current = false

                audio.crossOrigin = 'anonymous'
                audio.preload = 'auto'
                audio.src = audioUrl
                audio.volume = state.volume
                audio.load()

                if (standbyAudio) {
                    standbyAudio.pause()
                    standbyAudio.currentTime = 0
                }

                initAudioAnalyser()
                resumeAudioContext()

                dispatch({ type: 'SET_PLAYING', payload: true })

                try {
                    await audio.play()
                    log.info('Playback started')

                    // Track song in session and fetch recommendations in background (non-blocking)
                    handleSongPlayback(normalizedSong)
                } catch (playError) {
                    log.warn('Playback failed:', playError.message)
                    dispatch({ type: 'SET_PLAYING', payload: false })
                }
            }
        } catch (error) {
            log.error('playSong error:', error)
            dispatch({ type: 'SET_ERROR', payload: 'Failed to play song' })
        }
    }, [dispatch, activeAudioIndex, state.volume, resolveSongDetails, setPlaylistLoopSongs, initAudioAnalyser, resumeAudioContext, handleSongPlayback])

    const startRadio = useCallback(async (seedItem, type = 'song') => {
        log.info(`📻 Starting Radio seeded by ${type}:`, seedItem)
        
        let seedSong = null
        let queueTracks = []

        try {
            if (type === 'song') {
                seedSong = seedItem
                // Fetch recommendations for the seed song
                const response = await getRecommendations(seedSong.id, 15)
                if (response.success && response.recommendations && response.recommendations.length > 0) {
                    const fullSongs = await Promise.all(
                        response.recommendations.map(async (rec) => {
                            try {
                                const songResponse = await getSong(rec.song_id)
                                if (songResponse.success && songResponse.data) {
                                    return normalizeImageForSong(songResponse.data)
                                }
                            } catch (e) {}
                            return null
                        })
                    )
                    queueTracks = fullSongs.filter(s => s !== null)
                }
            } else if (type === 'artist') {
                const artistName = typeof seedItem === 'string' ? seedItem : (seedItem.name || seedItem.title || '')
                if (!artistName) return

                // Search songs by artist
                const searchResponse = await searchSongs(artistName, 0, 15)
                if (searchResponse.success && searchResponse.data?.results?.length > 0) {
                    const artistSongs = searchResponse.data.results.map(normalizeImageForSong)
                    seedSong = artistSongs[0]
                    queueTracks = artistSongs.slice(1)
                    
                    // Also fetch some recommendations for the first song to mix in
                    try {
                        const recResponse = await getRecommendations(seedSong.id, 8)
                        if (recResponse.success && recResponse.recommendations) {
                            const fullSongs = await Promise.all(
                                recResponse.recommendations.map(async (rec) => {
                                    try {
                                        const songResponse = await getSong(rec.song_id)
                                        if (songResponse.success && songResponse.data) {
                                            return normalizeImageForSong(songResponse.data)
                                        }
                                    } catch (e) {}
                                    return null
                                })
                            )
                            const recSongs = fullSongs.filter(s => s !== null)
                            // Mix them together uniquely
                            queueTracks = appendUnique(queueTracks, recSongs)
                        }
                    } catch (e) {
                        log.warn('Failed to fetch mix recommendations for artist radio seed song', e)
                    }
                }
            }

            if (seedSong) {
                // Clear existing queue and play seed song
                dispatch({ type: 'CLEAR_QUEUE' })
                await playSong(seedSong, [])
                
                if (queueTracks.length > 0) {
                    dispatch({ type: 'SET_QUEUE', payload: queueTracks })
                }
                
                toast.success(`Started radio based on "${seedSong.name || seedSong.title}"`)
            } else {
                toast.error('Could not find enough tracks to start radio')
            }
        } catch (err) {
            log.error('Failed to start radio:', err)
            toast.error('Error starting radio')
        }
    }, [playSong, dispatch])

    // Auto-extend queue if below 2 songs
    useEffect(() => {
        if (state.queue.length < 2 && (settings.smartAutoplay || settings.songRadioAutoplay) && state.currentSong?.id) {
            extendQueueIfNeeded()
        }
    }, [state.queue.length, state.currentSong?.id, settings.smartAutoplay, settings.songRadioAutoplay])

    const togglePlay = useCallback(() => {
        const audio = activeAudioIndex === 1 ? audio1Ref.current : audio2Ref.current
        if (!audio || !state.currentSong) return

        initAudioAnalyser()
        resumeAudioContext()

        if (state.isPlaying) {
            audio.pause()
        } else {
            audio.play().catch(() => {
                dispatch({ type: 'SET_PLAYING', payload: false })
            })
        }

        dispatch({ type: 'SET_PLAYING', payload: !state.isPlaying })
    }, [dispatch, state.isPlaying, state.currentSong, activeAudioIndex, initAudioAnalyser, resumeAudioContext])

    const handleNext = useCallback(async () => {
        if (state.repeatMode === 'one' && state.currentSong) {
            // Repeat current song
            if (audioRef.current) {
                audioRef.current.currentTime = 0
                audioRef.current.play()
            }
            return
        }

        // Playlist loop context takes highest precedence
        if (playlistLoopSongs && playlistLoopSongs.length > 0) {
            const remainingSongs = playlistLoopSongs.filter(s => s.id !== state.currentSong?.id)
            const nextRandomSong = remainingSongs.length > 0
                ? remainingSongs[Math.floor(Math.random() * remainingSongs.length)]
                : playlistLoopSongs[0]
            log.info('Playlist loop active - playing next random song from playlist:', nextRandomSong.name)
            await playSong(nextRandomSong, playlistLoopSongs)
            return
        }

        // Check if we need to extend queue (disabled as per user request to prevent random songs from polluting the queue)
        // await extendQueueIfNeeded()

        if (state.queue.length === 0) {
            // No more songs in queue - play a random song for continuous playback
            log.info('Queue empty - fetching random song for continuous playback')

            try {
                // Try to get a random song from recommendations first
                if (recommendations.length > 0) {
                    const randomRec = recommendations[Math.floor(Math.random() * recommendations.length)]
                    log.info('Playing random recommendation:', randomRec.name)
                    await playSong(randomRec)
                    return
                }

                // Fallback: Fetch a For You mix and play a random song
                const mix = await getForYouMix(10)
                if (mix?.songs?.length > 0) {
                    const randomSong = mix.songs[Math.floor(Math.random() * mix.songs.length)]
                    log.info('Playing random song from For You mix:', randomSong.name)
                    await playSong(randomSong)
                    return
                }

                // Last resort: stop playing
                log.warn('No songs available for continuous playback')
                dispatch({ type: 'SET_PLAYING', payload: false })
                if (audioRef.current) {
                    audioRef.current.pause()
                }
            } catch (error) {
                log.error('Failed to fetch random song:', error)
                dispatch({ type: 'SET_PLAYING', payload: false })
                if (audioRef.current) {
                    audioRef.current.pause()
                }
            }
            return
        }

        // Play next song and update queue
        const rawNextSong = state.queue[0]
        dispatch({ type: 'PLAY_NEXT' })

        try {
            const nextSong = await resolveSongDetails(rawNextSong)
            dispatch({ type: 'UPDATE_CURRENT_SONG', payload: normalizeImageForSong(nextSong) })

            const audioUrl = extractAudioUrl(nextSong)
            if (audioUrl && audioRef.current) {
                const audio = audioRef.current
                audio.src = audioUrl
                audio.load()

                try {
                    await audio.play()
                    dispatch({ type: 'SET_PLAYING', payload: true })

                    // Track song in session and fetch recommendations in background (non-blocking)
                    handleSongPlayback(normalizeImageForSong(nextSong))
                } catch (error) {
                    log.warn('Failed to play next song:', error)
                    dispatch({ type: 'SET_PLAYING', payload: false })
                }
            } else {
                log.warn('No audio URL found for next song')
                dispatch({ type: 'SET_PLAYING', payload: false })
            }
        } catch (err) {
            log.error('Failed to play next song in handleNext:', err)
            dispatch({ type: 'SET_PLAYING', payload: false })
        }
    }, [dispatch, state.repeatMode, state.currentSong, playlistLoopSongs, state.queue, recommendations, playSong, resolveSongDetails, handleSongPlayback])

    const handlePrevious = useCallback(async () => {
        // Restart if more than 3 seconds played
        if (state.progress > 3) {
            seekTo(0)
            return
        }

        // Go back in history
        if (state.history.length === 0) {
            seekTo(0)
            return
        }

        const rawPreviousSong = state.history[state.history.length - 1]
        dispatch({ type: 'PLAY_PREVIOUS' })

        try {
            const previousSong = await resolveSongDetails(rawPreviousSong)
            dispatch({ type: 'UPDATE_CURRENT_SONG', payload: normalizeImageForSong(previousSong) })

            const audioUrl = extractAudioUrl(previousSong)
            if (audioUrl && audioRef.current) {
                const audio = audioRef.current
                audio.src = audioUrl
                audio.load()

                try {
                    await audio.play()
                    dispatch({ type: 'SET_PLAYING', payload: true })
                    // Track song in session and fetch recommendations in background (non-blocking)
                    handleSongPlayback(normalizeImageForSong(previousSong))
                } catch (error) {
                    log.warn('Failed to play previous song:', error)
                    dispatch({ type: 'SET_PLAYING', payload: false })
                }
            } else {
                log.warn('No audio URL found for previous song')
                dispatch({ type: 'SET_PLAYING', payload: false })
            }
        } catch (err) {
            log.error('Failed to play previous song in handlePrevious:', err)
            dispatch({ type: 'SET_PLAYING', payload: false })
        }
    }, [dispatch, state.progress, state.history, resolveSongDetails, playSong, handleSongPlayback, seekTo])


    useEffect(() => {
        togglePlayRef.current = togglePlay
        handleNextRef.current = handleNext
        handlePreviousRef.current = handlePrevious
    }, [togglePlay, handleNext, handlePrevious])

    // Desktop app: the tray menu and hardware media keys drive the same actions
    useEffect(() => {
        let off = () => {}
        let alive = true
        onMediaControl({
            toggle: () => togglePlayRef.current?.(),
            next: () => handleNextRef.current?.(),
            previous: () => handlePreviousRef.current?.(),
        }).then((unlisten) => { if (alive) off = unlisten; else unlisten() })
        return () => { alive = false; off() }
    }, [])

    // ============================================================================
    // MEDIA SESSION API INTEGRATION
    // ============================================================================

    useEffect(() => {
        if (!('mediaSession' in navigator)) return

        if (state.currentSong) {
            const songName = state.currentSong.name || state.currentSong.title || 'Unknown Song'
            const artist = state.currentSong.primaryArtists || 'Unknown Artist'
            const albumName = state.currentSong.album?.name || state.currentSong.album || 'Unknown Album'
            
            const imageUrl0 = state.currentSong.image?.[0]?.link || state.currentSong.image?.[0]?.url || state.currentSong.imageUrl || ''
            const imageUrl1 = state.currentSong.image?.[1]?.link || state.currentSong.image?.[1]?.url || state.currentSong.imageUrl || ''
            const imageUrl2 = state.currentSong.image?.[2]?.link || state.currentSong.image?.[2]?.url || state.currentSong.imageUrl || ''

            navigator.mediaSession.metadata = new window.MediaMetadata({
                title: songName,
                artist: artist,
                album: albumName,
                artwork: [
                    { src: imageUrl0 || '/logo.svg', sizes: '96x96', type: 'image/jpeg' },
                    { src: imageUrl1 || '/logo.svg', sizes: '150x150', type: 'image/jpeg' },
                    { src: imageUrl2 || '/logo.svg', sizes: '500x500', type: 'image/jpeg' }
                ]
            })
        }

        navigator.mediaSession.playbackState = state.isPlaying ? 'playing' : 'paused'

    }, [state.currentSong, state.isPlaying])

    useEffect(() => {
        if (!('mediaSession' in navigator)) return

        const actionHandlers = [
            ['play', togglePlay],
            ['pause', togglePlay],
            ['previoustrack', handlePrevious],
            ['nexttrack', handleNext],
            ['seekbackward', () => {
                const audio = activeAudioIndex === 1 ? audio1Ref.current : audio2Ref.current
                if (audio) {
                    seekTo(Math.max(0, audio.currentTime - 10))
                }
            }],
            ['seekforward', () => {
                const audio = activeAudioIndex === 1 ? audio1Ref.current : audio2Ref.current
                if (audio) {
                    seekTo(Math.min(audio.duration || 0, audio.currentTime + 10))
                }
            }],
            ['seekto', (details) => {
                if (details.seekTime !== undefined) {
                    seekTo(details.seekTime)
                }
            }]
        ]

        for (const [action, handler] of actionHandlers) {
            try {
                navigator.mediaSession.setActionHandler(action, handler)
            } catch (error) {
                log.warn(`Media Session action [${action}] is not supported:`, error)
            }
        }

        return () => {
            for (const [action] of actionHandlers) {
                try {
                    navigator.mediaSession.setActionHandler(action, null)
                } catch (e) {}
            }
        }
    }, [togglePlay, handlePrevious, handleNext, seekTo, activeAudioIndex])

    useEffect(() => {
        if (!('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) return
        if (!state.currentSong) return

        const audio = activeAudioIndex === 1 ? audio1Ref.current : audio2Ref.current
        if (audio && audio.duration && !isNaN(audio.duration) && !isNaN(audio.currentTime)) {
            try {
                navigator.mediaSession.setPositionState({
                    duration: audio.duration,
                    playbackRate: audio.playbackRate || 1.0,
                    position: audio.currentTime
                })
            } catch (err) {
                log.warn('Error setting Media Session position state:', err)
            }
        }
    }, [state.currentSong, state.progress, state.duration, activeAudioIndex])

    const saveCustomEqPreset = useCallback(async (name, gains) => {
        if (!name) return { success: false, error: 'Name is required' }
        const newPreset = { name, gains }

        setCustomEqPresets(prev => {
            const filtered = prev.filter(p => p.name.toLowerCase() !== name.toLowerCase())
            const next = [...filtered, newPreset]
            localStorage.setItem('saafy_dsp_custom_eq_presets', JSON.stringify(next))
            return next
        })

        const user = encryptedGetItem('saafy_user', null)
        if (user) {
            const userId = user.id || user._id
            const currentSettings = {
                vocalReducerEnabled,
                eqPreset: name,
                eqGains: gains,
                reverbEnabled,
                reverbMix,
                reverbType,
                settings,
                crossfadeTime
            }
            try {
                const updatedPresets = [...customEqPresets.filter(p => p.name.toLowerCase() !== name.toLowerCase()), newPreset]
                await syncCloudSettings(userId, currentSettings, updatedPresets)
                log.info('Custom EQ Preset synced to Cloud successfully')
            } catch (err) {
                log.warn('Failed to sync Custom EQ Preset to Cloud:', err)
            }
        }

        toast.show('Equalizer', `Preset "${name}" saved successfully.`, 'success')
        return { success: true }
    }, [customEqPresets, vocalReducerEnabled, reverbEnabled, reverbMix, reverbType, settings, crossfadeTime, toast])

    const deleteCustomEqPreset = useCallback(async (name) => {
        setCustomEqPresets(prev => {
            const next = prev.filter(p => p.name !== name)
            localStorage.setItem('saafy_dsp_custom_eq_presets', JSON.stringify(next))
            return next
        })

        const user = encryptedGetItem('saafy_user', null)
        if (user) {
            const userId = user.id || user._id
            const currentSettings = {
                vocalReducerEnabled,
                eqPreset,
                eqGains,
                reverbEnabled,
                reverbMix,
                reverbType,
                settings,
                crossfadeTime
            }
            try {
                const updatedPresets = customEqPresets.filter(p => p.name !== name)
                await syncCloudSettings(userId, currentSettings, updatedPresets)
                log.info('Custom EQ Preset deletion synced to Cloud')
            } catch (err) {
                log.warn('Failed to sync preset deletion to Cloud:', err)
            }
        }

        toast.show('Equalizer', `Preset "${name}" deleted.`, 'info')
    }, [customEqPresets, eqPreset, eqGains, vocalReducerEnabled, reverbEnabled, reverbMix, reverbType, settings, crossfadeTime, toast])

    const setSleepTimer = useCallback((minutes) => {
        if (minutes === 'ended') {
            setSleepTimerType('track-end')
            setSleepTimerTimeLeft(null)
            toast.show('Sleep Timer', 'Playback will pause at the end of this track.', 'info')
        } else if (minutes === null) {
            setSleepTimerType(null)
            setSleepTimerTimeLeft(null)
            toast.show('Sleep Timer', 'Sleep timer disabled.', 'info')
        } else {
            const secs = Number(minutes) * 60
            setSleepTimerTimeLeft(secs)
            setSleepTimerType('time')
            toast.show('Sleep Timer', `Playback will pause in ${minutes} minutes.`, 'info')
        }
    }, [toast])

    const [playbackRate, setPlaybackRateState] = useState(() => {
        try {
            const v = Number(localStorage.getItem('saafy_playback_rate'))
            return v >= 0.5 && v <= 2 ? v : 1
        } catch { return 1 }
    })
    const setPlaybackRate = useCallback((rate) => {
        const r = Math.min(2, Math.max(0.5, Number(rate) || 1))
        setPlaybackRateState(r)
        try { localStorage.setItem('saafy_playback_rate', String(r)) } catch { /* private mode */ }
    }, [])
    // A new source resets the element's rate, so re-apply on song / deck changes too.
    useEffect(() => {
        ;[audio1Ref.current, audio2Ref.current].forEach((a) => {
            if (!a) return
            a.defaultPlaybackRate = playbackRate
            a.playbackRate = playbackRate
            a.preservesPitch = true
        })
    }, [playbackRate, activeAudioIndex, state.currentSong?.id])

    const resetPlayerStateOnLogout = useCallback(() => {
        setCustomEqPresets([])
        localStorage.removeItem('saafy_dsp_custom_eq_presets')
        setEqPresetState('Flat')
        setEqGains([0, 0, 0, 0, 0])
        setReverbEnabled(false)
        setVocalReducerEnabled(false)
        if (eqFiltersRef.current) {
            eqFiltersRef.current.forEach(filter => {
                if (filter) filter.gain.value = 0
            })
        }
    }, [])

    const combinedPlaylists = useMemo(() => {
        const user = encryptedGetItem('saafy_user', null)
        if (!user) return []

        const likedSongsPlaylist = {
            _id: 'liked-songs-playlist-id',
            name: 'Liked Songs',
            songs: likedSongs,
            isLikedSongs: true,
            createdAt: new Date().toISOString()
        }
        return [likedSongsPlaylist, ...playlists]
    }, [playlists, likedSongs])

    // ============================================================================
    // CONTEXT VALUE
    // ============================================================================

    const value = {
        ...state,
        audioRef,
        playSong,
        togglePlay,
        handleNext,
        handlePrevious,
        skipNext: handleNext,
        skipPrevious: handlePrevious,
        setVolume,
        seekTo,
        toggleRepeat,
        toggleShuffle,
        addToQueue,
        queueSongs,
        unqueueSongs,
        removeFromQueue,
        reorderQueue,
        clearQueue,
        clearError,
        // Recommendations
        recommendations,
        recommendationsLoading,
        currentRecommendedSongId,
        fetchRecommendations,
        startRadio,
        dominantColor,
        // Playlists
        playlists: combinedPlaylists,
        playlistsLoading,
        loadPlaylists,
        createPlaylist,
        updatePlaylist,
        deletePlaylist,
        addSongToPlaylist,
        removeSongFromPlaylist,
        importSpotifyPlaylist,
        // Liked Songs
        likedSongs,
        // Listening History
        listeningHistory,
        loadListeningHistory,
        // Liked Songs
        likedSongIds,
        loadLikedSongs,
        toggleLikeSong,
        // Immersive Player Overlay State
        isImmersiveOpen,
        setIsImmersiveOpen,
        // Queue Side Panel State
        isQueueOpen,
        setIsQueueOpen,
        toggleQueue,
        crossfadeTime,
        setCrossfadeTime: (time) => {
            const val = Number(time) || 0
            setCrossfadeTime(val)
            localStorage.setItem('saafy_settings_crossfade', String(val))
        },
        // Analyser visualizer
        analyserNode,
        // DSP & Audio Effects
        eqGains,
        setEqGain,
        eqPreset,
        setEqPreset,
        reverbEnabled,
        toggleReverb,
        reverbMix,
        setReverbMix: setReverbMixValue,
        reverbType,
        setReverbType: updateReverbType,
        vocalReducerEnabled,
        toggleVocalReducer,
        // Premium Settings
        premiumSettings: settings,
        togglePremiumSetting,
        // Sleep Timer
        sleepTimerTimeLeft,
        sleepTimerType,
        setSleepTimer,
        playbackRate,
        setPlaybackRate,
        // Custom EQ Presets
        customEqPresets,
        saveCustomEqPreset,
        deleteCustomEqPreset,
        // Cloud Profile & Sync
        loadCloudSettingsAndHistory,
        syncSettingsToCloud,
        resetPlayerStateOnLogout
    }

    useEffect(() => {
        audioRef.current = activeAudioIndex === 1 ? audio1Ref.current : audio2Ref.current
    }, [activeAudioIndex])

    // Stable view of `value` that ignores `progress`. Functions are wrapped once so their
    // identity never changes (they always call the latest version).
    const latestValue = useRef(value)
    latestValue.current = value
    const stableFns = useRef({})
    const coreRef = useRef(null)
    const core = {}
    for (const key of Object.keys(value)) {
        if (key === 'progress') continue
        const v = value[key]
        if (typeof v === 'function') {
            core[key] = stableFns.current[key] || (stableFns.current[key] = (...args) => latestValue.current[key]?.(...args))
        } else {
            core[key] = v
        }
    }
    const prevCore = coreRef.current
    const same = prevCore && Object.keys(core).length === Object.keys(prevCore).length &&
        Object.keys(core).every((k) => Object.is(core[k], prevCore[k]))
    const coreValue = same ? prevCore : core
    coreRef.current = coreValue

    return (
        <PlayerCoreContext.Provider value={coreValue}>
        <PlayerProgressContext.Provider value={state.progress}>
        <PlayerContext.Provider value={value}>
            {children}
            <audio
                ref={audio1Ref}
                crossOrigin="anonymous"
                preload="metadata"
                onPlay={() => dispatch({ type: 'SET_PLAYING', payload: true })}
                onPause={() => dispatch({ type: 'SET_PLAYING', payload: false })}
            />
            <audio
                ref={audio2Ref}
                crossOrigin="anonymous"
                preload="metadata"
                onPlay={() => dispatch({ type: 'SET_PLAYING', payload: true })}
                onPause={() => dispatch({ type: 'SET_PLAYING', payload: false })}
            />
        </PlayerContext.Provider>
        </PlayerProgressContext.Provider>
        </PlayerCoreContext.Provider>
    )
}

// ============================================================================
// HOOK
// ============================================================================

export const usePlayer = () => {
    const context = useContext(PlayerContext)
    if (!context) {
        throw new Error('usePlayer must be used within a PlayerProvider')
    }
    return context
}

/** Everything except playback position; does not re-render on every tick. */
export const usePlayerCore = () => {
    const context = useContext(PlayerCoreContext)
    if (!context) {
        throw new Error('usePlayerCore must be used within a PlayerProvider')
    }
    return context
}

/** Playback position in seconds; updates several times a second. */
export const usePlayerProgress = () => useContext(PlayerProgressContext)
