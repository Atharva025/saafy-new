import { useEffect, useState } from 'react'
import TastePicker from './TastePicker'
import { readTaste } from './taste'
import { syncTaste } from './tasteSync'

/** Keeps the taste profile in step with the account, and greets a new one with the setup. */
export function TasteProfile({ userId }) {
  const [setup, setSetup] = useState(null)

  useEffect(() => { syncTaste(userId) }, [userId])

  useEffect(() => {
    const open = () => setSetup(readTaste())
    window.addEventListener('saafy-new-account', open)
    return () => window.removeEventListener('saafy-new-account', open)
  }, [])

  return setup && <TastePicker welcome open initial={setup} onClose={() => setSetup(null)} />
}
