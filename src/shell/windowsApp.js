import { useEffect, useState } from 'react'
import { isDesktop } from '@/lib/desktop'

// The Windows app is offered only to Windows browsers, and only once a release with an installer exists.
const LATEST = 'https://api.github.com/repos/Atharva025/saafy-new/releases/latest'
const wanted = () => !isDesktop && /windows nt/i.test(navigator.userAgent)

let request = null
function findInstaller() {
  request ??= fetch(LATEST, { headers: { Accept: 'application/vnd.github+json' } })
    .then((res) => {
      if (res.status === 404) return null // nothing released yet
      if (!res.ok) throw new Error(`GitHub answered ${res.status}`)
      return res.json()
    })
    .then((release) => {
      const file = release?.assets?.find((a) => a.name.endsWith('-setup.exe'))
      return file ? { version: release.tag_name.replace(/^v/, ''), url: file.browser_download_url } : null
    })
    .catch(() => { request = null; return null }) // offline or rate limited: look again next time
  return request
}

/** The newest Windows installer as { version, url }, or null when there is nothing to offer here. */
export function useWindowsApp() {
  const [app, setApp] = useState(null)
  useEffect(() => {
    if (!wanted()) return undefined
    let alive = true
    findInstaller().then((found) => { if (alive) setApp(found) })
    return () => { alive = false }
  }, [])
  return app
}

// GitHub serves the file as an attachment, so the page and the music stay as they are.
export const downloadWindowsApp = (app) => window.location.assign(app.url)
