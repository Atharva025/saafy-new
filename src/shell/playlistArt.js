/** Default covers for playlists without their own picture. Built-in SVGs, so nothing is fetched. */
const art = (from, to, glyph) => `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="240" height="240" fill="url(#g)"/><g transform="translate(72 72) scale(4)" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${glyph}</g></svg>`,
)}`

const NOTES = '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'
const HEART = '<path fill="#fff" d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.500 4 3 5.500l7 7Z"/>'

export const LIKED_ID = 'liked-songs-playlist-id'
const PLAYLIST_ART = art('#3a3a3f', '#19191c', NOTES)
const LIKED_ART = art('#e8663c', '#7a2413', HEART)

export const playlistCover = (playlist) => {
  if (playlist?.isLikedSongs || playlist?._id === LIKED_ID) return LIKED_ART
  return playlist?.image || PLAYLIST_ART
}
