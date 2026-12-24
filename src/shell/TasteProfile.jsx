import { useEffect, useState } from 'react'
import TastePicker from './TastePicker'
import { readTaste } from './taste'
import { syncTaste } from './tasteSync'
import { syncFollowing } from './following'

/** Keeps the taste profile and the artists you follow in step with the account, and greets a new one with the setup. */
export function TasteProfile({ userId }) {
  const [setup, setSetup] = useState(null)

  useEffect(() => { syncTaste(userId); syncFollowing(userId) }, [userId])

  useEffect(() => {
    const open = () => setSetup(readTaste())
    window.addEventListener('saafy-new-account', open)
    return () => window.removeEventListener('saafy-new-account', open)
  }, [])

  return setup && <TastePicker welcome open initial={setup} onClose={() => setSetup(null)} />
}
