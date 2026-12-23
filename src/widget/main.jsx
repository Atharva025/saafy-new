import { createRoot } from 'react-dom/client'
import { Widget } from './Widget'
import './widget.css'

// The desktop app's mini player: a second small window that shows what the main one is playing.
// It has no player of its own. State arrives as events and every button sends one back (shell/WidgetBridge.jsx).
createRoot(document.getElementById('root')).render(<Widget />)
