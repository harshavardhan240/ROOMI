import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

import { ListingForm } from '@/components/owner/listing-form'
import { DashboardPageHeader, SectionError } from '@/components/dashboard/ui'
import { FormMessage } from '@/components/ui/form-message'
import { isOnboardingComplete, requireRole } from '@/lib/auth/session'
import { emptyListingFormValues } from '@/lib/listing-form'

export const metadata: Metadata = {
  title: 'Add a listing',
  description: 'Create a new PG, room or flat listing near campus in a guided multi-step editor.',
}

export default async function NewOwnerListingPage() {
  const { supabase, user, profile } = await requireRole('owner', '/owner/listings/new')

  if (!isOnboardingComplete(profile)) redirect('/onboarding')

  const { data, error } = await supabase
    .from('colleges')
    .select('id, name, city')
    .eq('is_active', true)
    .order('name', { ascending: true })

  const colleges = (data ?? []) as Array<{ id: string; name: string; city: string }>

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="My listings · New"
        title={
          <>
            Bring your room <em className="italic text-accent">to campus.</em>
          </>
        }
        description="Walk through the basics, location pin, rent, amenities, rules, photos and surroundings. Save a draft any time, then submit for Roomi review when it is ready."
        actions={
          <Link
            href="/owner/listings"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Back to my listings
          </Link>
        }
      />

      <FormMessage tone="info">
        New listings stay hidden from students until Roomi reviews and approves them. You can keep
        editing a draft or pending listing at any time.
      </FormMessage>

      {error ? (
        <SectionError>
          We could not load the college list right now. Refresh the page to try again.
        </SectionError>
      ) : colleges.length === 0 ? (
        <SectionError>
          No active colleges are available right now, so a listing cannot be submitted yet. Please
          contact Roomi support from your profile.
        </SectionError>
      ) : (
        <ListingForm
          ownerId={user.id}
          initialValues={emptyListingFormValues()}
          colleges={colleges}
        />
      )}
    </div>
  )
}
