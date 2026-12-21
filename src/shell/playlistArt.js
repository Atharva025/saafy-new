/** Default covers for playlists without their own picture. Built-in SVGs, so nothing is fetched. */
const art = (from, to, glyph) => `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="240" height="240" fill="url(#g)"/><g transform="translate(72 72) scale(4)" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${glyph}</g></svg>`,
)}`

/**
 * The default cover: a record sliding in from the corner, under Saafy's waveform mark.
 * No text, so it stays clean from the 24px sidebar thumbnail up to the page header.
 */
const record = (from, to, label) => {
  const grooves = [96, 84, 72, 60].map((r) => `<circle cx="160" cy="160" r="${r}" fill="none" stroke="#fff" stroke-opacity=".09"/>`).join('')
  const bars = [[24, 34, 14], [36, 26, 30], [48, 31, 20], [60, 37, 8]].map(([x, y, h]) => `<rect x="${x}" y="${y}" width="6" height="${h}" rx="3" fill="#fff" fill-opacity=".92"/>`).join('')
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="240" height="240" fill="url(#g)"/><circle cx="160" cy="160" r="108" fill="#0d0d10" fill-opacity=".88"/>${grooves}<circle cx="160" cy="160" r="38" fill="${label}"/><circle cx="160" cy="160" r="7" fill="#0d0d10"/>${bars}</svg>`,
  )}`
}

// Deep, muted colours; the playlist's name picks one, so it keeps the same cover everywhere.
const RECORDS = [
  ['#c9572f', '#4a1a0e', '#ff8a62'], // ember
  ['#7a4a8c', '#24122e', '#c99ad8'], // plum
  ['#1f7a74', '#082a2b', '#6fc7bd'], // teal
  ['#3f5aa6', '#121a38', '#92a9e8'], // indigo
  ['#a8425a', '#33101c', '#ec93a6'], // rose
  ['#8a7a2e', '#2a240b', '#d8c46a'], // olive
].map(([from, to, label]) => record(from, to, label))

const recordFor = (name = '') => RECORDS[[...String(name)].reduce((sum, c) => (sum * 31 + c.codePointAt(0)) >>> 0, 0) % RECORDS.length]

const HEART = '<path fill="#fff" d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.500 4 3 5.500l7 7Z"/>'

export const LIKED_ID = 'liked-songs-playlist-id'
const LIKED_ART = art('#e8663c', '#7a2413', HEART)

export const playlistCover = (playlist) => {
  if (playlist?.isLikedSongs || playlist?._id === LIKED_ID) return LIKED_ART
  return playlist?.image || recordFor(playlist?.name)
}
