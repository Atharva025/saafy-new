/** Adapters between the API/player song shape and the design-system `track` shape. */
// Saved songs keep `image` as a URL string, API songs as an array of sizes. Check for the
// string first: indexing one gives a character, whose built-in `.link` is a function.
const rawImage = (song) => {
  const image = song?.image
  if (typeof image === 'string' && image) return image
  const sized = [2, 1, 0].map((i) => image?.[i]?.link || image?.[i]?.url)
  return [...sized, song?.imageUrl].find((v) => typeof v === 'string' && v) || ''
}

const pickImage = (song) => {
  const src = rawImage(song)
  return src.includes('artist-default') ? '' : src
}

const firstArtistId = (song) => {
  const a = Array.isArray(song?.artists) ? song.artists[0] : song?.artists?.primary?.[0]
  return a?.id ? String(a.id) : ''
}

const decode = (v) => String(v || '')
  .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')

export const toTrack = (song) => ({
  raw: song,
  artistHref: firstArtistId(song) ? `#/artist/${firstArtistId(song)}` : undefined,
  albumHref: song?.album?.id ? `#/album/${song.album.id}` : undefined,
  id: song?.id,
  title: decode(song?.name || song?.title) || 'Unknown title',
  artist: decode(song?.primaryArtists || song?.artist) || 'Unknown artist',
  album: decode(typeof song?.album === 'string' ? song.album : song?.album?.name),
  image: pickImage(song),
  duration: Number(song?.duration) || 0,
})

export const coverOf = pickImage

export const playlistName = (p) => String(p?.name || '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'")
