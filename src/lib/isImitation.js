/** Karaoke tracks, chiptune emulations and other stand-ins for the real recording. */
const IMITATION = /karaoke|\b(8|16)[\s-]?bit\b|\bemulation\b|originally performed|made (famous|popular) by|in the style of|\binstrumental (version|cover)\b|\btribute version\b|\bringtone\b|\bmusic box\b|\bcover version\b|\blullaby (version|rendition)/i

export const isImitation = (song) =>
  IMITATION.test([
    song?.name, song?.title,
    typeof song?.album === 'string' ? song.album : song?.album?.name,
    song?.primaryArtists, song?.artist,
  ].filter(Boolean).join(' | '))
