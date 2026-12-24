import { Check, Plus } from 'lucide-react'
import { Button } from '@/ui'
import { useToast } from '@/context/ToastContext'
import { photoOf } from './artistLookup'
import { toggleFollow, useFollowing } from './following'
import { toTrack } from './track'

/** Following an artist puts their new music on Home and the New releases page. */
export function FollowButton({ artist, size = 'sm', className }) {
  const toast = useToast()
  const on = useFollowing().some((a) => a.id === String(artist.id))
  const name = toTrack({ name: artist.name }).title

  const toggle = async () => {
    if (!(await toggleFollow({ id: artist.id, name, image: photoOf(artist) }))) toast.error("Couldn't save that. Check your connection.")
  }
  return (
    <Button variant="secondary" size={size} icon={on ? Check : Plus} aria-pressed={on} aria-label={`Follow ${name}`} onClick={toggle} className={className}>
      {on ? 'Following' : 'Follow'}
    </Button>
  )
}
