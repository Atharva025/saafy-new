import { cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { toTrack } from '../track'
import { greeting, ideas } from './forYou'
import { ask, askAbout, canAsk } from '../assistantStore'

const CHIP = 'sf-assistant-pill-q min-h-9 touch:min-h-11 max-w-full truncate rounded-full px-4'

/** The start screen: a question, the message box, and a few ways to begin. */
export function Welcome({ user, preferences, about, children }) {
  const { listeningHistory = [], likedSongs = [], currentSong } = usePlayer()
  const name = (user?.displayName || user?.username || '').split(' ')[0]

  return (
    <div className="flex min-h-full flex-col justify-center py-8">
      <header className="px-2 text-center">
        <p className="text-sm text-sf-fg-muted">{greeting()}{name ? `, ${name}` : ''}</p>
        <h1 className="mt-2 text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-sf-fg md:text-4xl">What do you want to hear?</h1>
      </header>

      <div className="mt-5">{children}</div>

      {!about && (
        <ul className="mt-4 flex flex-wrap justify-center gap-2 [@media(max-height:560px)]:hidden">
          {canAsk(currentSong) && (
            <li className="max-w-full">
              <button type="button" onClick={() => askAbout(currentSong)} className={cn(CHIP, FOCUS_RING)}>
                Ask about “{toTrack(currentSong).title}”
              </button>
            </li>
          )}
          {ideas({ history: listeningHistory, liked: likedSongs, preferences }).map(({ title, prompt }) => (
            <li key={title} className="max-w-full">
              <button type="button" onClick={() => ask(prompt)} className={cn(CHIP, FOCUS_RING)}>{title}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
