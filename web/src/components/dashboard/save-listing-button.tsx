import { Heart, HeartOff, Trash2 } from 'lucide-react'

import { saveListingAction, unsaveListingAction } from '@/actions/student'
import { SubmitButton } from '@/components/dashboard/form-controls'

export function SaveListingButton({
  listingId,
  saved,
  returnTo,
  savedLabel = 'Saved',
}: {
  listingId: string
  saved: boolean
  returnTo: string
  savedLabel?: string
}) {
  const Action = saved ? unsaveListingAction : saveListingAction
  return (
    <form action={Action}>
      <input type="hidden" name="listingId" value={listingId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <SubmitButton variant={saved ? 'secondary' : 'primary'}>
        {saved ? (
          <>
            <HeartOff className="size-3.5" aria-hidden />
            {savedLabel}
          </>
        ) : (
          <>
            <Heart className="size-3.5" aria-hidden />
            Save room
          </>
        )}
      </SubmitButton>
    </form>
  )
}

export function RemoveSavedButton({
  listingId,
  returnTo,
}: {
  listingId: string
  returnTo: string
}) {
  return (
    <form action={unsaveListingAction}>
      <input type="hidden" name="listingId" value={listingId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <SubmitButton variant="ghost" pendingLabel="Removing…">
        <Trash2 className="size-3.5" aria-hidden />
        Remove
      </SubmitButton>
    </form>
  )
}
