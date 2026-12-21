import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Surface, Skeleton } from '@/ui'
import { getSong } from '@/lib/api'
import ClipPicker from '../ClipPicker'

/** A shared clip link: #/clip/:id?s=start&d=length */
export default function ClipPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const [state, setState] = useState({ id: null, song: null })

  useEffect(() => {
    let alive = true
    getSong(id).then((res) => { if (alive) setState({ id, song: res?.data?.id ? res.data : null }) })
    return () => { alive = false }
  }, [id])

  const start = Number(params.get('s'))

  return (
    <div className="mx-auto max-w-2xl pt-4">
      <p className="sf-eyebrow">Shared clip</p>
      <h1 className="sf-page-title mb-6 mt-1.5">Listen to this part</h1>
      {state.id !== id ? (
        <Skeleton className="h-64" />
      ) : !state.song ? (
        <Surface level={1} className="px-5 py-4 text-sm text-sf-fg-muted" role="alert">This clip couldn't be loaded.</Surface>
      ) : (
        <Surface level={1} className="p-5 sm:p-6">
          <ClipPicker
            key={`${id}-${params}`}
            song={state.song}
            initialStart={params.has('s') && start >= 0 ? start : null}
            initialLength={Number(params.get('d')) || 15}
          />
        </Surface>
      )}
    </div>
  )
}
