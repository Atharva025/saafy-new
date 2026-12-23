import { useEffect, useRef, useState } from 'react'
import { Heart, Maximize2, Music2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, X } from 'lucide-react'

const native = '__TAURI_INTERNALS__' in window
const MAX_AHEAD = 2 // seconds it may count on by itself; a report comes every second
const POSITION = 'saafy-widget-position'

// `npm run dev`, then /widget.html: the design in a browser tab. ?theme=light and ?paused change it.
const DEMO = import.meta.env.DEV && !native ? {
  id: 'demo', title: 'Tu Mil Jaaye (From "KING")', artist: 'Sachin-Jigar, Ed Sheeran, Arijit Singh', canLike: true, liked: true, shuffle: true, repeat: 'none',
  image: 'https://c.saavncdn.com/871/Brahmastra-Original-Motion-Picture-Soundtrack-Hindi-2022-20221006155213-500x500.jpg',
  playing: !location.search.includes('paused'), position: 96, duration: 268, light: location.search.includes('light'),
} : null

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

async function send(action, value) {
  if (!native) return
  const { emitTo } = await import('@tauri-apps/api/event')
  emitTo('main', 'widget-control', { action, value })
}
async function call(command, args) {
  if (!native) return undefined
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke(command, args)
}

/** The main window reports the position now and then; in between it is counted here, so the bar moves smoothly. */
function usePosition(song) {
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (!song) return undefined
    const start = performance.now()
    const read = () => setNow(Math.min(song.duration || 0, song.position + (song.moving ? Math.min(MAX_AHEAD, (performance.now() - start) / 1000) : 0)))
    read()
    if (!song.moving) return undefined
    const timer = setInterval(read, 250)
    return () => clearInterval(timer)
  }, [song])
  return now
}

function Seek({ position, duration }) {
  const track = useRef(null)
  const [drag, setDrag] = useState(null) // 0…1 while the handle is held
  const at = (e) => {
    const box = track.current.getBoundingClientRect()
    return Math.min(1, Math.max(0, (e.clientX - box.left) / box.width))
  }
  const done = drag ?? (duration ? position / duration : 0)
  return (
    <div className="seek-row">
      <span className="time">{fmt(done * duration)}</span>
      <div
        ref={track}
        className="seek"
        data-held={drag !== null || undefined}
        role="slider"
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(done * duration)}
        aria-valuetext={fmt(done * duration)}
        onPointerDown={(e) => { if (e.button || !duration) return; e.currentTarget.setPointerCapture(e.pointerId); setDrag(at(e)) }}
        onPointerMove={(e) => drag !== null && setDrag(at(e))}
        onPointerUp={(e) => { if (drag === null) return; send('seek', at(e) * duration); setDrag(null) }}
        onPointerCancel={() => setDrag(null)}
      >
        <div className="rail"><div className="fill" style={{ transform: `scaleX(${done})` }} /></div>
        <div className="knob" style={{ left: `${done * 100}%` }} />
      </div>
      <span className="time end">{fmt(duration)}</span>
    </div>
  )
}

const Tool = ({ icon: Icon, label, size, fill, on, className = '', ...rest }) => (
  <button type="button" aria-label={label} title={label} aria-pressed={on} className={`tool ${className}`} {...rest}>
    <Icon size={size} fill={fill ? 'currentColor' : 'none'} strokeWidth={2} aria-hidden="true" />
  </button>
)

export function Widget() {
  const [song, setSong] = useState(DEMO)
  const [failed, setFailed] = useState('') // the cover that didn't load
  const [entry, setEntry] = useState(0)
  const position = usePosition(song)

  useEffect(() => {
    if (!native) return undefined
    let alive = true
    const offs = []
    const keep = (off) => (alive ? offs.push(off) : off())
    ;(async () => {
      const [{ listen }, { getCurrentWindow }] = await Promise.all([import('@tauri-apps/api/event'), import('@tauri-apps/api/window')])
      keep(await listen('widget-state', (e) => setSong(e.payload)))
      keep(await listen('widget-shown', () => setEntry((n) => n + 1)))
      let saving
      keep(await getCurrentWindow().onMoved(({ payload: { x, y } }) => {
        clearTimeout(saving)
        saving = setTimeout(() => localStorage.setItem(POSITION, JSON.stringify({ x, y })), 300)
      }))
      let saved = null
      try { saved = JSON.parse(localStorage.getItem(POSITION)) } catch { /* start in the corner */ }
      await call('place_widget', { at: saved })
      send('hello') // asks for the current song
    })()
    const noMenu = (e) => e.preventDefault()
    window.addEventListener('contextmenu', noMenu)
    return () => { alive = false; offs.forEach((off) => off()); window.removeEventListener('contextmenu', noMenu) }
  }, [])

  if (!song) return null
  const cover = song.image && song.image !== failed ? song.image : ''

  return (
    <section key={entry} aria-label="Saafy mini player" className="card" data-theme={song.light ? 'light' : 'dark'}>
      <div className="art">
        <button type="button" className="cover" aria-label="Open Saafy" title="Open Saafy" onClick={() => call('open_main')}>
          {cover ? <img key={cover} src={cover} alt="" draggable="false" onError={() => setFailed(cover)} /> : <Music2 size={32} strokeWidth={1.5} aria-hidden="true" />}
          <span className="scrim"><Maximize2 size={20} aria-hidden="true" /></span>
        </button>
        <Tool icon={X} label="Hide mini player" size={13} className="close" onClick={() => call('hide_widget')} />
      </div>

      <div className="panel">
        {/* everything in the panel that isn't a control moves the window */}
        <div data-tauri-drag-region className="drag" onDoubleClick={() => call('open_main')} />
        <div className="heading">
          <div className="text">
            <p className="title">{song.title}</p>
            <p className="artist">{song.artist}</p>
          </div>
          {song.canLike && <Tool icon={Heart} label={song.liked ? 'Remove from liked songs' : 'Like'} size={16} fill={song.liked} on={!!song.liked} className="like" onClick={() => send('like')} />}
        </div>

        <Seek position={position} duration={song.duration || 0} />

        <div className="controls">
          <Tool icon={Shuffle} label="Shuffle" size={15} on={!!song.shuffle} className="mode" onClick={() => send('shuffle')} />
          <Tool icon={SkipBack} label="Previous" size={17} fill onClick={() => send('previous')} />
          <button type="button" className="play" aria-label={song.playing ? 'Pause' : 'Play'} title={song.playing ? 'Pause' : 'Play'} onClick={() => send('toggle')}>
            {song.playing ? <Pause size={16} fill="currentColor" strokeWidth={0} aria-hidden="true" /> : <Play size={16} fill="currentColor" strokeWidth={0} className="nudge" aria-hidden="true" />}
          </button>
          <Tool icon={SkipForward} label="Next" size={17} fill onClick={() => send('next')} />
          <Tool icon={song.repeat === 'one' ? Repeat1 : Repeat} label={song.repeat === 'one' ? 'Repeat this song' : 'Repeat'} size={15} on={song.repeat === 'one' || song.repeat === 'all'} className="mode" onClick={() => send('repeat')} />
        </div>
      </div>
    </section>
  )
}
