import { useEffect } from 'react'
import { useToast } from '@/context/ToastContext'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { speedLabel } from '../playbackPresets'
import { updateMessage, useAssistant } from '../assistantStore'

const songCount = (n) => `${n} ${n === 1 ? 'song' : 'songs'}`

/** Does one thing the assistant asked for. Returns what to tell the listener, and how to take it back. */
function perform(action, player, lastSongs) {
  const { currentSong, isPlaying, shuffleMode, playbackRate, sleepTimerType, sleepTimerTimeLeft } = player

  if (action.type === 'sleep') {
    const before = sleepTimerType === 'track-end' ? 'ended' : sleepTimerType === 'time' ? Math.ceil(sleepTimerTimeLeft / 60) : null
    player.setSleepTimer(action.minutes)
    const label = action.minutes === null ? 'Sleep timer off' : action.minutes === 'ended' ? 'Stops after this song' : `Stops in ${action.minutes} minutes`
    return { label, undo: () => player.setSleepTimer(before) }
  }
  if (action.type === 'speed') {
    player.setPlaybackRate(action.rate)
    return { label: `Playing at ${speedLabel(action.rate)}`, undo: () => player.setPlaybackRate(playbackRate) }
  }
  if (action.type === 'volume') {
    const now = player.volume ?? 1
    const next = action.percent !== undefined ? action.percent / 100
      : action.change === 'up' ? Math.min(1, now + 0.15)
      : action.change === 'down' ? Math.max(0, now - 0.15)
      : action.change === 'mute' ? 0 : now > 0 ? now : 0.7
    player.setVolume(Math.round(next * 100) / 100)
    return { label: next === 0 ? 'Muted' : `Volume ${Math.round(next * 100)}%`, undo: () => player.setVolume(now) }
  }
  if (action.type === 'shuffle') {
    if (!!shuffleMode === action.on) return { label: `Shuffle is already ${action.on ? 'on' : 'off'}` }
    player.toggleShuffle()
    return { label: `Shuffle ${action.on ? 'on' : 'off'}`, undo: () => player.toggleShuffle() }
  }
  if (action.type === 'queue') {
    const songs = action.songs?.length ? action.songs : lastSongs
    if (!songs.length) return { label: 'There was nothing to queue' }
    const added = player.queueSongs(songs, action.next)
    if (!added.length && !action.next) return { label: 'Those are already in your queue' }
    return {
      label: `${songCount(songs.length)} ${action.next ? 'playing next' : 'added to your queue'}`,
      undo: added.length ? () => player.unqueueSongs(added) : undefined,
    }
  }

  if (!currentSong) return { label: 'Nothing is on the player yet' }
  if (action.type === 'radio') {
    player.startRadio(currentSong)
    return { label: 'Starting radio from this song' }
  }
  if (action.type === 'skip') {
    player.handleNext()
    return { label: 'Skipped to the next song' }
  }
  if (action.type === 'pause' || action.type === 'resume') {
    if (isPlaying === (action.type === 'resume')) return { label: isPlaying ? 'Already playing' : 'Already paused' }
    player.togglePlay()
    return { label: action.type === 'resume' ? 'Playing' : 'Paused' }
  }
  return null
}

/** Mounted in the shell, so an answer still takes effect if you have left the Assistant page. */
export function AssistantActions({ userId }) {
  const { messages } = useAssistant()
  const player = usePlayer()
  const toast = useToast()

  useEffect(() => {
    const index = messages.findIndex((m) => m.actions?.length && !m.done)
    if (index < 0) return
    const lastSongs = messages.slice(0, index + 1).findLast((m) => m.songs?.length)?.songs || []
    const done = messages[index].actions.map((a) => {
      const result = a.type === 'save_playlist' ? saveDraft(a, index) : perform(a, player, lastSongs)
      return result && { ...result, type: a.type }
    }).filter(Boolean)
    updateMessage(index, { done })

    // The draft is saved only when the listener asked for it, in words or by voice.
    function saveDraft(action, at) {
      const draftAt = messages.slice(0, at + 1).findLastIndex((m) => m.isDraft && m.songs?.length)
      const draft = messages[draftAt]
      const name = action.name || draft?.playlistName?.trim()
      if (!userId) return { label: 'Sign in to save a playlist' }
      if (!draft || !name) return { label: 'There is no draft to save' }
      if (draft.savedId) return { label: `“${name}” is already saved` }
      updateMessage(draftAt, { saving: true })
      player.createPlaylist(userId, name, null, draft.songs).then((created) => {
        updateMessage(draftAt, { saving: false, savedId: created?._id })
        toast[created ? 'success' : 'error'](created ? `Saved “${name}” to your library` : 'Couldn’t save the playlist')
      })
      return { label: `Saving “${name}”` }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, player])

  return null
}
