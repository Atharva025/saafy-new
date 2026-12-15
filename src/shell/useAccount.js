import { useCallback, useEffect, useState } from 'react'
import { encryptedGetItem, encryptedSetItem } from '@/lib/encryption'
import { usePlayer } from '@/context/PlayerContext'
import { useToast } from '@/context/ToastContext'

/** Current signed-in user + sign-in/out actions (mirrors what the legacy HomePage does). */
export function useAccount() {
  const { loadPlaylists, loadCloudSettingsAndHistory, loadLikedSongs, loadListeningHistory, resetPlayerStateOnLogout } = usePlayer()
  const toast = useToast()
  const [user, setUser] = useState(() => encryptedGetItem('saafy_user', null))

  const userId = user ? user.id || user._id : null
  useEffect(() => {
    if (userId) loadPlaylists(userId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  const onLoginSuccess = useCallback((u) => {
    setUser(u)
    const id = u.id || u._id
    loadPlaylists(id)
    loadCloudSettingsAndHistory(id)
    loadLikedSongs(id)
  }, [loadPlaylists, loadCloudSettingsAndHistory, loadLikedSongs])

  const signOut = useCallback(() => {
    encryptedSetItem('saafy_user', null)
    setUser(null)
    loadPlaylists(null)
    loadListeningHistory('guest')
    loadLikedSongs(null)
    sessionStorage.removeItem('saafy_session_restore_checked')
    resetPlayerStateOnLogout()
    toast.info('Signed out successfully')
  }, [loadPlaylists, loadListeningHistory, loadLikedSongs, resetPlayerStateOnLogout, toast])

  return { user, onLoginSuccess, signOut }
}
