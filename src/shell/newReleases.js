import { useEffect, useState } from 'react'
import { getReleases } from '@/lib/api'

const BATCH = 10 // the most the server takes at once
const MAX_ARTISTS = 60
const FRESH = 30 * 60 * 1000
const cache = new Map() // artist id → { at, releases }

async function load(ids) {
  const missing = ids.filter((id) => !(cache.get(id)?.at > Date.now() - FRESH))
  let failed = false
  for (let i = 0; i < missing.length; i += BATCH) {
    const res = await getReleases(missing.slice(i, i + BATCH)).catch(() => null)
    if (!res?.success) { failed = true; continue }
    Object.entries(res.releases).forEach(([id, releases]) => cache.set(id, { at: Date.now(), releases }))
  }
  return failed
}

/** One entry per album or single, newest first, with the followed artists who are on it in `by`. */
function merge(artists) {
  const all = new Map()
  for (const artist of artists) {
    for (const r of cache.get(artist.id)?.releases || []) {
      const known = all.get(r.id)
      if (known) known.by.push(artist.name)
      else all.set(r.id, { ...r, by: [artist.name] })
    }
  }
  return [...all.values()].sort((a, b) => b.date.localeCompare(a.date))
}

/** { releases, loading, failed, retry } for the artists you follow. */
export function useNewReleases(artists) {
  const [state, setState] = useState({ key: null, releases: [], failed: false })
  const [attempt, setAttempt] = useState(0)
  const followed = artists.slice(0, MAX_ARTISTS)
  const key = followed.map((a) => a.id).join()

  useEffect(() => {
    if (!key) return undefined
    let alive = true
    load(key.split(',')).then((failed) => alive && setState({ key, releases: merge(followed), failed }))
    return () => { alive = false }
  }, [key, attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  return {
    releases: key ? state.releases : [],
    loading: !!key && state.key === null,
    failed: state.failed,
    retry: () => { setState({ key: null, releases: [], failed: false }); setAttempt((n) => n + 1) },
  }
}

const parse = (date) => new Date(`${date}T00:00:00`)
export const releaseDay = (date) => parse(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** [{ title, list }] by age, without empty groups. */
export function byAge(releases, now = Date.now()) {
  const days = (r) => (now - parse(r.date)) / 864e5
  return [
    { title: 'This week', list: releases.filter((r) => days(r) < 8) },
    { title: 'This month', list: releases.filter((r) => days(r) >= 8 && days(r) < 31) },
    { title: 'Earlier', list: releases.filter((r) => days(r) >= 31) },
  ].filter((g) => g.list.length)
}
