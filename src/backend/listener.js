// What the assistant may know about a listener: music only, never name or email.
const text = (v, max = 80) => String(v || '').slice(0, max)
const list = (v, max) => (Array.isArray(v) ? v : []).filter((x) => typeof x === 'string').slice(0, max).map((x) => text(x, 40))
const song = (s) => `${text(s?.name)} – ${text(s?.primaryArtists || s?.artistName)}`

const top = (values, n) => {
  const count = new Map()
  values.filter(Boolean).forEach((v) => count.set(v, (count.get(v) || 0) + 1))
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, n).map(([v]) => v)
}

/** `picks` is what the listener chose in the app; everything else is read by user id. */
export function listener(userId, picks, { Favorite, PlayLog, Playlist }) {
  return {
    async taste() {
      const [plays, liked] = await Promise.all([
        PlayLog.find({ userId }).sort({ playedAt: -1 }).limit(200).lean(),
        Favorite.find({ userId }).sort({ createdAt: -1 }).limit(25).lean(),
      ])
      return {
        chosenLanguages: list(picks?.languages, 10),
        chosenArtists: list(picks?.artists, 20),
        mostPlayedArtists: top(plays.map((p) => text(p.artistName)), 8),
        mostPlayedSongs: top(plays.map((p) => song({ name: p.songName, artistName: p.artistName })), 10),
        recentlyPlayed: [...new Set(plays.slice(0, 30).map((p) => song({ name: p.songName, artistName: p.artistName })))].slice(0, 12),
        likedSongs: liked.map((f) => song(f.song)),
      }
    },
    async playlists() {
      const found = await Playlist.find({ userId }, { name: 1, songs: 1 }).limit(20).lean()
      return found.map((p) => ({ name: text(p.name), count: p.songs.length, songs: p.songs.slice(0, 12).map(song) }))
    },
  }
}
