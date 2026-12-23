import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { startPwa } from './shell/usePwa'
import { isDesktop, startDesktop } from './lib/desktop'

startPwa()
// a data attribute, because the theme code rewrites the class list
if (isDesktop) {
  document.documentElement.dataset.desktop = ''
  startDesktop()
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
