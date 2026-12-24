import { Command, Disc3, Download, LayoutGrid, PictureInPicture2, Radio, Scissors, Smartphone, TrendingUp } from 'lucide-react'

/**
 * Release notes, newest first: what people read in "What's new". Written by hand, for listeners. Commit messages are
 * never shown, so a push without a new entry here changes the last-updated date and announces nothing.
 *
 * How to write them: say what someone can do now, not what was changed in the code. Short, plain sentences.
 * No file names, "various fixes" or "made some changes". Leave out anything a listener would not notice.
 *
 * version   Must be higher than the one below it (1.2.0, 1.10.0 …). The first entry is the app's version;
 *           the Windows app replaces the last number with a build number.
 * title     The headline: the best thing in this release, in a few words.
 * summary   One or two sentences under it.
 * features  One to four things worth showing. The first one gets the big picture.
 *   title, body, icon   Headline, one or two sentences, a lucide icon.
 *   art                 Optional picture from ART in shell/WhatsNewArt.jsx.
 *   cta                 Optional button: { label, to: '/page' } or { label, action: 'install' | 'palette' }.
 *   desktop             true = only shown in the Windows app.
 * improved, fixed       One line each. For the Windows app only: { text, desktop: true }.
 */
export const CHANGELOG = [
  {
    version: '1.3.0',
    date: '2026-12-24',
    title: 'Never miss new music',
    summary: 'Follow the artists you love and hear what they release next. And see what everyone is playing, in your language.',
    features: [
      {
        title: 'Follow artists, get their new releases',
        body: 'Press Follow on any artist, and their new albums and singles appear on Home and on the New releases page. Saafy leaves out old songs that have only been repackaged.',
        icon: Disc3,
        art: 'releases',
        cta: { label: 'Find artists to follow', to: '/releases' },
      },
      {
        title: 'Charts in 14 languages',
        body: 'The most popular songs right now, across India or in Hindi, Punjabi, Tamil, Telugu, Marathi and more.',
        icon: TrendingUp,
        cta: { label: 'See the charts', to: '/charts' },
      },
    ],
    improved: ['The Artists page now shows everyone you follow at the top.'],
    fixed: ['Pages for some artists, including Diljit Dosanjh and A.R. Rahman, now open.'],
  },
  {
    version: '1.2.0',
    date: '2026-12-23',
    title: 'Saafy, wherever you listen',
    summary: 'Your music now fits every screen you use, and Saafy is better at finding what to play next.',
    features: [
      {
        title: 'A mini player for your desktop',
        body: 'Minimise Saafy and a small player stays on screen, so you can pause, skip or like a song without leaving what you are doing. Drag it wherever you like.',
        icon: PictureInPicture2,
        art: 'mini',
        desktop: true,
      },
      {
        title: 'Redesigned for phones and tablets',
        body: 'Every screen has been laid out again for touch, with a new player, larger buttons and your music always within reach of your thumb.',
        icon: Smartphone,
        art: 'phone',
      },
      {
        title: 'Song radio that keeps the mood',
        body: 'Start a radio from any song and Saafy lines up music that belongs with it: the same artists, the same album and playlists they feature in.',
        icon: Radio,
      },
    ],
    improved: [
      'Saafy updates itself when you open it, and never interrupts a song to do it.',
      'See when Saafy was last updated at the bottom of Home and in Settings.',
      { text: 'Choose whether Saafy opens when you start your computer, and whether closing it keeps the music playing.', desktop: true },
    ],
    fixed: [
      'The last song you played now starts properly when you come back to Saafy.',
      { text: 'Home, search and albums load again in the Windows app.', desktop: true },
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-22',
    title: 'Saafy is now an app',
    summary: 'Install Saafy on your phone or computer, share the best part of a song, and get anywhere in a couple of keystrokes.',
    features: [
      {
        title: 'Install it anywhere',
        body: 'Saafy opens in its own window, with its own icon, and keeps itself up to date.',
        icon: Download,
        art: 'install',
        cta: { label: 'Install Saafy', action: 'install' },
      },
      {
        title: 'Clips: straight to the best part',
        body: 'Saafy finds the best 15 or 30 seconds of a song. Adjust it, then share the link.',
        icon: Scissors,
        art: 'clip',
        cta: { label: 'Open Clips', to: '/clips' },
      },
      {
        title: 'Jump to anything',
        body: 'Search music, open any page or control playback from one box. On a keyboard, press Ctrl K or ⌘ K.',
        icon: Command,
        art: 'palette',
        cta: { label: 'Try it', action: 'palette' },
      },
      {
        title: 'Less clutter, more music',
        body: 'Pages are calmer and line up properly, and album colours now reach the top of the screen.',
        icon: LayoutGrid,
        art: 'design',
      },
    ],
    improved: [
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
