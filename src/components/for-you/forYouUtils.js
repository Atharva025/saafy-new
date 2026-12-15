export function getSongImageUrl(song) {
  if (!song) return ''
  const fromArray = (arr) => {
    if (!Array.isArray(arr)) return ''
    for (let i = arr.length - 1; i >= 0; i--) {
      const item = arr[i]
      if (!item) continue
      if (typeof item === 'string' && (item.startsWith('http') || item.startsWith('data:'))) return item
      if (item.link) return item.link
      if (item.url) return item.url
    }
    return ''
  }
  return song.imageUrl || (typeof song.image === 'string' ? song.image : '') || fromArray(song.image)
}

export function formatMixLanguages(metadata, discovery) {
  if (metadata?.languages?.length) {
    return metadata.languages.map((l) => l.charAt(0).toUpperCase() + l.slice(1)).join(' · ')
  }
  if (discovery && typeof discovery === 'object') {
    const keys = Object.keys(discovery).filter((k) => discovery[k]?.songs?.length)
    if (keys.length) return keys.slice(0, 4).map((k) => k.charAt(0).toUpperCase() + k.slice(1)).join(' · ')
  }
  return null
}
