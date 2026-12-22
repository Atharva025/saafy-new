import { useEffect, useState } from 'react'
import { MonitorSmartphone, X } from 'lucide-react'
import { Button, Cover, IconButton } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { getActiveSession } from '@/lib/api'
import { toTrack } from './track'

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/**
 * After signing in, if you were listening on another device in the last
 * 15 minutes, offer to carry on from the same song and second. Asked once
 * per browser session, and never while something is already playing here.
 */
export function ResumePrompt({ user, hidden }) {
  const { currentSong, isPlaying, playSong, seekTo } = usePlayer()
  const [session, setSession] = useState(null)
  const uid = user ? String(user.id || user._id) : null

  useEffect(() => {
    if (!uid) { setSession(null); return undefined }
    const key = `saafy_resume_asked_${uid}`
    if (sessionStorage.getItem(key)) return undefined
    sessionStorage.setItem(key, '1')
    let alive = true
    getActiveSession(uid).then((res) => {
      if (!alive || !res?.success || !res.active || !res.session?.currentSong) return
      if (res.session.currentSong.id === currentSong?.id) return
      setSession(res.session)
    })
    return () => { alive = false }
    // only on sign-in: reacting to currentSong would re-ask on every song
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid])

  // Starting something here makes the offer stale.
  useEffect(() => { if (isPlaying) setSession(null) }, [isPlaying])

  if (!session || hidden) return null
  const t = toTrack(session.currentSong)
  const at = Math.floor(session.progressSeconds || 0)

  const resume = () => {
    playSong(session.currentSong, session.queue?.length ? session.queue : [session.currentSong])
    if (at > 3) setTimeout(() => seekTo(at), 600)
    setSession(null)
  }

  return (
    <div role="region" aria-label="Continue listening" className="sf-glass-strong fixed bottom-[calc(var(--sf-player-h,76px)+var(--sf-player-gap,12px)+0.75rem)] left-1/2 z-[1400] flex w-[min(28rem,calc(100vw-1.5rem))] -translate-x-1/2 items-center gap-3 rounded-sf-xl p-3 shadow-sf-3 max-md:bottom-[calc(var(--sf-player-h,76px)+4.5rem)]">
      <Cover src={t.image} sizes="48px" alt="" className="size-12 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-sf-fg-subtle"><MonitorSmartphone size={12} aria-hidden="true" /> On your other device</p>
        <p className="truncate text-sm font-semibold text-sf-fg">{t.title}</p>
        <p className="truncate text-xs text-sf-fg-muted">{t.artist}{at > 3 ? ` · from ${fmt(at)}` : ''}</p>
      </div>
      <Button variant="primary" size="sm" onClick={resume}>Continue</Button>
      <IconButton icon={X} size="sm" label="Dismiss" onClick={() => setSession(null)} />
    </div>
  )
}
