const KEY = 'saafy_taste'

export const TASTE_LANGUAGES = ['Hindi', 'English', 'Punjabi', 'Marathi', 'Tamil', 'Telugu', 'Bengali', 'Gujarati', 'Kannada', 'Malayalam']
export const TASTE_ARTISTS = [
  'Arijit Singh', 'A.R. Rahman', 'Shreya Ghoshal', 'Diljit Dosanjh', 'Atif Aslam', 'Sonu Nigam',
  'Neha Kakkar', 'Badshah', 'Jubin Nautiyal', 'Kishore Kumar', 'Lata Mangeshkar', 'Pritam',
  'Anirudh Ravichander', 'Sidhu Moose Wala', 'Ajay-Atul', 'Taylor Swift', 'The Weeknd', 'Ed Sheeran',
]

/** What the listener told us they like. `done` is true once they picked or skipped. */
export const readTaste = () => {
  try {
    const t = JSON.parse(localStorage.getItem(KEY))
    return { done: !!t?.done, owner: t?.owner, languages: t?.languages || [], artists: t?.artists || [], avoid: t?.avoid || [] }
  } catch { return { done: false, languages: [], artists: [], avoid: [] } }
}

export const writeTaste = ({ languages, artists, avoid }, owner) => {
  try { localStorage.setItem(KEY, JSON.stringify({ languages, artists, avoid, owner, done: true })) } catch { /* private mode */ }
  window.dispatchEvent(new Event('saafy-taste'))
}
