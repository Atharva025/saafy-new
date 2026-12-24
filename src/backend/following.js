// The artists a listener follows. Saved at `user.settings.following`, newest first.
const MAX = 200
const PHOTO = /^https:\/\/[\w.-]+\.(saavncdn|jiosaavn)\.com\/[\w./%-]+$/

const cleanArtist = (a) => ({
  id: String(a?.id ?? ''),
  name: String(a?.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 80),
  image: PHOTO.test(a?.image) ? a.image : '',
})

export function cleanFollowing(list) {
  const seen = new Set()
  return (Array.isArray(list) ? list : []).map(cleanArtist)
    .filter((a) => /^\d{1,12}$/.test(a.id) && a.name && !seen.has(a.id) && seen.add(a.id))
    .slice(0, MAX)
}

/** Only the changes are sent, so two devices never overwrite each other's list. */
export function changeFollowing(list, { add, remove } = {}) {
  const gone = new Set((Array.isArray(remove) ? remove : []).map(String))
  return cleanFollowing([...cleanFollowing(add), ...list].filter((a) => !gone.has(a.id)))
}
