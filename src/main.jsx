import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './shell/whatsNew' // before App: it checks stored data the app is about to write
import App from './App.jsx'
import { startPwa } from './shell/usePwa'
import { isDesktop } from './lib/desktop'

startPwa()
// a data attribute, because the theme code rewrites the class list
if (isDesktop) document.documentElement.dataset.desktop = ''

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
