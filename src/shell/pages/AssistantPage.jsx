import { useCallback, useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { SlidersHorizontal, SquarePen, Sparkles } from 'lucide-react'
import { Button, IconButton } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { loadPreferences, resetChat, useAssistant } from '../assistantStore'
import { Composer } from '../assistant/Composer'
import { Conversation } from '../assistant/Conversation'
import { PreferencesDialog } from '../assistant/PreferencesDialog'
import { Welcome } from '../assistant/Welcome'

// Exactly the space between the top bar and the player: only the middle scrolls.
const PAGE = 'relative mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col'

export default function AssistantPage() {
  const { user, openAuth } = useOutletContext()
  const owner = user ? user.id || user._id : null
  const chat = useAssistant()
  const scroller = useRef(null)
  const { setIsImmersiveOpen, setIsQueueOpen } = usePlayer()

  // Arriving from the full-screen player or the queue should show the chat.
  useEffect(() => {
    setIsImmersiveOpen?.(false)
    setIsQueueOpen?.(false)
  }, [chat.about, setIsImmersiveOpen, setIsQueueOpen])

  // Another account must not see this one's chat.
  useEffect(() => { if (chat.owner !== owner) resetChat(owner, chat.about) }, [chat.owner, owner, chat.about])
  const messages = chat.owner === owner ? chat.messages : []

  const [editing, setEditing] = useState(false)
  const closePreferences = useCallback(() => setEditing(false), [])
  useEffect(() => { if (owner && chat.owner === owner && !chat.preferences) loadPreferences() }, [owner, chat.owner, chat.preferences])

  useEffect(() => {
    if (messages.length) scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })
  }, [messages.length, chat.busy])

  if (!user) {
    return (
      <div className={PAGE}>
        <section className="my-auto px-6 text-center">
          <span className="sf-assistant-mark mx-auto grid size-12 place-items-center rounded-full">
            <Sparkles size={20} aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-balance text-2xl font-bold tracking-tight text-sf-fg md:text-3xl">Ask for music in your own words</h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-sf-fg-muted">Sign in to get songs picked from your taste and build playlists together.</p>
          <Button variant="primary" className="mt-6" onClick={openAuth}>Sign in</Button>
        </section>
      </div>
    )
  }

  const started = messages.length > 0
  const composer = <Composer about={chat.about} busy={chat.busy} />

  return (
    <div className={PAGE}>
      <div className={started ? 'flex shrink-0 items-center justify-end gap-1 pb-1' : 'absolute right-0 top-0 z-10 flex gap-1'}>
        <IconButton icon={SlidersHorizontal} size="sm" label="Music preferences" title="Music preferences" onClick={() => setEditing(true)} />
        {started && <IconButton icon={SquarePen} size="sm" label="New chat" title="New chat" onClick={() => resetChat()} />}
      </div>

      {started ? (
        <>
          <div ref={scroller} className="sf-scroll min-h-0 flex-1 overflow-y-auto pb-4 pr-1">
            <Conversation messages={messages} busy={chat.busy} userId={owner} />
          </div>
          {composer}
        </>
      ) : (
        <div className="sf-scroll min-h-0 flex-1 overflow-y-auto">
          <Welcome user={user} preferences={chat.preferences} about={chat.about}>{composer}</Welcome>
        </div>
      )}
      <PreferencesDialog open={editing} onClose={closePreferences} />
    </div>
  )
}
