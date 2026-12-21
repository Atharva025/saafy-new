import { useCallback, useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { SlidersHorizontal, SquarePen, Sparkles } from 'lucide-react'
import { Button } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { loadPreferences, resetChat, useAssistant } from '../assistantStore'
import { Composer } from '../assistant/Composer'
import { Conversation } from '../assistant/Conversation'
import { PreferencesDialog } from '../assistant/PreferencesDialog'
import { Welcome } from '../assistant/Welcome'

// Exactly the space between the top bar and the player: only the middle scrolls.
const PAGE = 'mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col'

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
  const preferencesButton = (
    <Button
      variant="ghost"
      size="sm"
      icon={SlidersHorizontal}
      onClick={() => setEditing(true)}
      className="border border-sf-border/80 bg-sf-surface-2/45 text-sf-fg-muted hover:border-sf-border-strong hover:bg-sf-surface-3 hover:text-sf-fg"
    >
      <span className="max-[380px]:sr-only">Preferences</span>
    </Button>
  )

  useEffect(() => {
    if (messages.length) scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })
  }, [messages.length, chat.busy])

  if (!user) {
    return (
      <div className={PAGE}>
        <section className="sf-empty-state relative my-auto overflow-hidden rounded-sf-xl px-6 py-14 text-center md:px-10 md:py-20">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_85%_65%_at_50%_0%,var(--sf-accent-soft),transparent_58%)]" />
          <div className="relative z-[1] mx-auto max-w-md">
            <span className="sf-assistant-mark mx-auto grid size-14 place-items-center rounded-full shadow-sf-2">
              <Sparkles size={24} aria-hidden="true" />
            </span>
            <p className="sf-eyebrow mt-5">AI Assistant</p>
            <h1 className="sf-gradient-headline mt-2 text-balance text-2xl font-bold tracking-tight md:text-3xl">Ask for music in your own words</h1>
            <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-sf-fg-muted">Sign in and the assistant can suggest songs from your taste and build playlists with you.</p>
            <Button variant="primary" className="mt-7" onClick={openAuth}>Sign in</Button>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className={PAGE}>
      {messages.length === 0 ? (
        <div className="sf-scroll min-h-0 flex-1 overflow-y-auto px-0.5 pb-3 pr-1">
          <Welcome user={user} action={preferencesButton} preferences={chat.preferences} onEdit={() => setEditing(true)} />
        </div>
      ) : (
        <>
          <header className="sf-assistant-divider flex shrink-0 items-center justify-between gap-3 pb-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span aria-hidden="true" className="sf-assistant-mark grid size-7 shrink-0 place-items-center rounded-full">
                <Sparkles size={13} />
              </span>
              <h1 className="truncate text-base font-semibold tracking-tight text-sf-fg sm:text-lg">Assistant</h1>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {preferencesButton}
              <Button
                variant="ghost"
                size="sm"
                icon={SquarePen}
                onClick={() => resetChat()}
                className="border border-sf-border/80 bg-sf-surface-2/45 text-sf-fg-muted hover:border-sf-border-strong hover:bg-sf-surface-3 hover:text-sf-fg"
              >
                <span className="max-[380px]:sr-only">New chat</span>
              </Button>
            </div>
          </header>
          <div ref={scroller} className="sf-scroll min-h-0 flex-1 overflow-y-auto py-5 pr-1.5">
            <Conversation messages={messages} busy={chat.busy} userId={owner} />
          </div>
        </>
      )}
      <Composer about={chat.about} busy={chat.busy} />
      <PreferencesDialog open={editing} onClose={closePreferences} />
    </div>
  )
}
