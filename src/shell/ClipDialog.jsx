import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Modal } from '@/ui'
import ClipPicker from './ClipPicker'

/** Opens the clip picker for whatever `openClip(song)` sends. Lives in the shell. */
export function ClipDialog() {
  const [song, setSong] = useState(null)
  useEffect(() => {
    const open = (e) => setSong(e.detail)
    window.addEventListener('saafy-clip', open)
    return () => window.removeEventListener('saafy-clip', open)
  }, [])
  const close = useCallback(() => setSong(null), [])
  const { pathname } = useLocation()
  useEffect(close, [pathname, close])

  return (
    <Modal open={!!song} onClose={close} title="Make a clip" size="lg">
      {song && <ClipPicker key={song.id} song={song} />}
    </Modal>
  )
}
