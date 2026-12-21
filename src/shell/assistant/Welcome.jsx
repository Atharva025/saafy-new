import { ArrowUpRight, BookmarkCheck, CloudRain, Compass, Disc3, Dumbbell, Heart, History, Languages, ListMusic } from 'lucide-react'
import { Cover, cn, FOCUS_RING } from '@/ui'
import { usePlayerCore as usePlayer } from '@/context/PlayerContext'
import { toTrack } from '../track'
import { greeting, ideas, topArtists } from './forYou'
import { ask, askAbout, canAsk } from '../assistantStore'
import { SONG_QUESTIONS } from './questions'

const ICONS = { mix: ListMusic, liked: Heart, recent: History, discover: Compass, era: Disc3, language: Languages, night: CloudRain, workout: Dumbbell }

/** Small equalizer indicator matching the rest of the shell. */
function LiveEq({ playing }) {
  if (!playing) {
    return <span aria-hidden="true" className="size-1.5 rounded-full bg-sf-accent/80" />
  }
  return (
    <span aria-hidden="true" className="flex h-2.5 items-end gap-[2px]">
      {[0, 0.2, 0.4].map((delay) => (
        <span
          key={delay}
          className="h-full w-[2px] origin-bottom rounded-full bg-sf-accent animate-[sf-eq_0.9s_ease-in-out_infinite] motion-reduce:animate-none"
          style={{ animationDelay: `${delay}s` }}
        />
      ))}
    </span>
  )
}

/** The song on the player is the most useful place to start, when there is one. */
function FromNowPlaying() {
  const { currentSong, isPlaying } = usePlayer()
  if (!canAsk(currentSong)) return null
  const track = toTrack(currentSong)
  const start = (question) => { askAbout(currentSong); ask(question) }

  return (
    <section className="sf-featured rounded-sf-xl bg-sf-surface-2 p-3.5 sm:p-4 lg:flex lg:items-center lg:gap-4">
      {track.image && (
        <div aria-hidden="true" className="sf-wash pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0 scale-125 bg-cover bg-center opacity-20 blur-3xl saturate-150"
            style={{ backgroundImage: `url("${track.image}")` }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-sf-surface-1/65 via-sf-surface-1/45 to-sf-surface-1/65" />
        </div>
      )}
      <div className="relative z-[1] flex min-w-0 flex-1 items-center gap-3.5">
        <Cover src={track.image} alt="" sizes="52px" framed className="size-12 shrink-0 !rounded-sf-md sm:size-[52px]" />
        <div className="min-w-0">
          <p className="sf-eyebrow flex items-center gap-1.5">
            <LiveEq playing={isPlaying} />
            <span>On your player</span>
          </p>
          <p className="mt-1 truncate text-sm font-semibold text-sf-fg">{track.title}</p>
          <p className="truncate text-xs text-sf-fg-muted">{track.artist}</p>
        </div>
      </div>
      <div className="sf-assistant-scroll-fade relative z-[1] mt-3 flex shrink-0 gap-2 overflow-x-auto sf-no-scrollbar lg:mt-0">
        {SONG_QUESTIONS.map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={() => start(q.prompt)}
            className={cn('sf-assistant-pill-q shrink-0 rounded-full px-3', FOCUS_RING)}
          >
            {q.label}
          </button>
        ))}
      </div>
    </section>
  )
}

/** The start screen. It has to fit the window, so short windows drop the extras. */
export function Welcome({ user, action, preferences, onEdit }) {
  const { listeningHistory = [], likedSongs = [] } = usePlayer()
  const name = (user?.displayName || user?.username || '').split(' ')[0]
  const artists = topArtists(listeningHistory, likedSongs)
  const notes = preferences?.notes || []

  return (
    <div className="flex flex-col gap-4 pt-1 md:gap-5 md:pt-2">
      <header>
        <div className="flex items-center justify-between gap-3">
          <p className="sf-eyebrow">{greeting()}{name ? `, ${name}` : ''}</p>
          {action}
        </div>
        <h1 className="sf-gradient-headline mt-1.5 text-2xl font-bold tracking-tight md:text-[2rem] md:leading-[1.12]">What do you want to hear?</h1>
        {notes.length > 0 && (
          <button
            type="button"
            onClick={onEdit}
            className={cn(
              'mt-3 inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-sf-border bg-sf-surface-2/75 px-3 py-1 text-left text-xs text-sf-fg-muted shadow-[var(--sf-inset-highlight)] sf-transition hover:border-sf-border-strong hover:bg-sf-surface-3 hover:text-sf-fg [@media(max-height:760px)]:hidden',
              FOCUS_RING,
            )}
          >
            <BookmarkCheck size={12} aria-hidden="true" className="shrink-0 text-sf-accent" />
            <span className="min-w-0 truncate">
              <span className="font-semibold text-sf-fg">Remembers:</span> {notes.join(' · ')}
            </span>
          </button>
        )}
      </header>

      {artists.length > 0 && (
        <section aria-labelledby="assistant-artists" className="[@media(max-height:700px)]:hidden">
          <h2 id="assistant-artists" className="sf-eyebrow mb-2.5">Your artists</h2>
          <ul className="grid grid-cols-4 gap-2 sm:gap-2.5">
            {artists.map((artist) => (
              <li key={artist.name} className="min-w-0">
                <button
                  type="button"
                  onClick={() => ask(`More songs by ${artist.name}, especially ones I may not know`)}
                  className={cn(
                    'sf-assistant-artist group flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-sf-lg p-1.5 sf-transition active:scale-[0.98] hover:bg-sf-surface-3/70 md:flex-row md:gap-2.5 md:rounded-full md:p-1 md:pr-3',
                    FOCUS_RING,
                  )}
                >
                  <Cover
                    src={artist.image}
                    alt=""
                    round
                    sizes="44px"
                    className="size-11 shrink-0 ring-1 ring-white/[0.08] sf-transition group-hover:scale-[1.04] md:size-9"
                  />
                  <span className="w-full min-w-0 truncate text-center text-xs font-semibold text-sf-fg md:text-left">{artist.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <FromNowPlaying />

      <section aria-labelledby="assistant-ideas" className="[@media(max-height:560px)]:hidden">
        <h2 id="assistant-ideas" className="sf-eyebrow mb-2.5">Picked for you</h2>
        <ul className="grid grid-cols-2 gap-2.5">
          {ideas({ history: listeningHistory, liked: likedSongs, preferences }).map(({ kind, title, hint, prompt }) => {
            const Icon = ICONS[kind]
            return (
              <li key={title} className="min-w-0">
                <button
                  type="button"
                  onClick={() => ask(prompt)}
                  className={cn(
                    'sf-assistant-idea group flex h-full w-full cursor-pointer items-center gap-3 rounded-sf-lg px-3 py-2.5 text-left sm:px-3.5 sm:py-3',
                    FOCUS_RING,
                  )}
                >
                  <span className="sf-assistant-idea-icon grid size-9 shrink-0 place-items-center rounded-sf-md max-sm:hidden">
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold leading-snug text-sf-fg sm:truncate">{title}</span>
                    <span className="mt-0.5 block truncate text-xs text-sf-fg-muted max-sm:hidden">{hint}</span>
                  </span>
                  <ArrowUpRight
                    size={15}
                    aria-hidden="true"
                    className="shrink-0 -translate-x-0.5 translate-y-0.5 text-sf-fg-subtle opacity-0 sf-transition group-hover:translate-x-0 group-hover:translate-y-0 group-hover:text-sf-accent group-hover:opacity-100 max-sm:hidden"
                  />
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
