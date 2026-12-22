import { Command, Download, LayoutGrid, Scissors } from 'lucide-react'

/**
 * What changed in each release, newest first. The first entry's version is the app's version.
 *
 * To announce a release, add an entry at the top and deploy. Everyone who used Saafy before sees
 * the "What's new" dialog once. A deploy without a new entry updates quietly.
 * The Windows app takes its version from here too: see "Releasing" in README.md.
 *
 * version      Must be higher than the one below it (1.2.0, 1.10.0 …).
 * highlights   Two to four things worth showing, each one step in the dialog:
 *   nav, title, body   Short name for the step list, headline, one or two plain sentences.
 *   icon               A lucide icon.
 *   art                Optional picture from ART in shell/WhatsNewArt.jsx. Without it the icon is shown large.
 *   cta                Optional button: { label, to: '/page' } or { label, action: 'install' | 'palette' }.
 * improvements Smaller changes, one line each.
 */
export const CHANGELOG = [
  {
    version: '1.1.0',
    date: '2026-12-22',
    title: 'December update',
    highlights: [
      {
        nav: 'Install Saafy',
        title: 'Saafy is now an app',
        body: 'Install it on your phone or computer and it opens in its own window, with its own icon. It keeps itself up to date.',
        icon: Download,
        art: 'install',
        cta: { label: 'Install Saafy', action: 'install' },
      },
      {
        nav: 'Clips',
        title: 'Straight to the best part',
        body: 'Saafy finds the best 15 or 30 seconds of a song. Play it, adjust it and share the link. The scissors button in the player clips the current song.',
        icon: Scissors,
        art: 'clip',
        cta: { label: 'Open Clips', to: '/clips' },
      },
      {
        nav: 'Quick search',
        title: 'Jump to anything',
        body: 'Search songs, artists and albums, open any page or control playback, all from one box. On a keyboard, press Ctrl K or ⌘ K.',
        icon: Command,
        art: 'palette',
        cta: { label: 'Try it', action: 'palette' },
      },
      {
        nav: 'Cleaner design',
        title: 'Less clutter, more music',
        body: 'Pages are calmer and line up properly, and album colours now reach the top of the screen.',
        icon: LayoutGrid,
        art: 'design',
      },
    ],
    improvements: [
      'Rows only show arrows when there is more to scroll.',
      'Add to playlist and make a clip are now in the player on larger screens.',
      'Settings shows which section you are reading.',
      'Text stays readable over the player on slower devices.',
      'Empty pages now tell you what to do next.',
    ],
  },
]

export const APP_VERSION = CHANGELOG[0].version

/** Positive when version `a` is newer than `b`. Compares numbers, so 1.10.0 is newer than 1.9.0. */
export function compareVersions(a, b) {
  const [x, y] = [a, b].map((v) => String(v).split('.').map((n) => parseInt(n, 10) || 0))
  for (let i = 0; i < 3; i += 1) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0)
  }
  return 0
}

export const releaseDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
