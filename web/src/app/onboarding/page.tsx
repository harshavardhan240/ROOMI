import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { AlertCircle, GraduationCap, Home } from 'lucide-react'
import { ROLE_LABELS } from '@roomi/shared'

import {
  OnboardingForm,
  type CollegeOption,
  type OnboardingDefaults,
} from '@/components/auth/onboarding-form'
import { FormMessage } from '@/components/ui/form-message'
import { isOnboardingComplete, requireUser } from '@/lib/auth/session'
import { roleHomePath } from '@/lib/auth/redirect'
import { firstParam } from '@/lib/search-params'

export const metadata: Metadata = {
  title: 'Set up your profile',
  description: 'Tell Roomi about yourself and how you use student housing.',
}

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const editing = firstParam(params.edit) === '1'
  const welcome = !editing && firstParam(params.welcome) === '1'
  const { supabase, profile } = await requireUser('/onboarding')

  if (profile.role === 'admin') redirect('/admin')

  const homeHref = roleHomePath(profile.role)
  const profileHref = `${homeHref}/profile`
  if (!editing && isOnboardingComplete(profile)) redirect(homeHref)

  const role = profile.role === 'owner' ? 'owner' : 'student'
  const roleLabel = ROLE_LABELS[profile.role]

  let colleges: CollegeOption[] = []
  let collegesState: 'ok' | 'error' | 'empty' = 'ok'

  if (role === 'student') {
    const { data, error } = await supabase
      .from('colleges')
      .select('id, name, city')
      .eq('is_active', true)
      .order('name', { ascending: true })

    if (error) {
      console.error('[onboarding] colleges query failed:', error.code)
      collegesState = 'error'
    } else if (!data || data.length === 0) {
      collegesState = 'empty'
    } else {
      colleges = data as CollegeOption[]
    }
  }

  const defaults: OnboardingDefaults = {
    fullName: profile.full_name ?? '',
    phone: profile.phone ?? '',
    collegeId: profile.college_id ?? '',
    collegeYear: profile.college_year ?? '',
    branch: profile.branch ?? '',
    businessName: profile.business_name ?? '',
    propertyArea: profile.property_area ?? '',
    propertyCount: profile.property_count ? String(profile.property_count) : '',
  }

  const RoleIcon = role === 'owner' ? Home : GraduationCap

  return (
    <div className="relative overflow-hidden pb-20 pt-28 sm:pt-36">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] bg-[radial-gradient(ellipse_at_18%_0%,rgba(232,117,87,0.16),transparent_58%)]"
      />

      <div className="relative mx-auto w-full max-w-[860px] px-5 sm:px-8">
        <header className="max-w-2xl">
          <p className="inline-flex flex-wrap items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
            {editing ? 'Edit details' : 'Almost there'}
            <span aria-hidden className="h-px w-6 bg-foreground/25" />
            <span className="inline-flex items-center gap-1.5 text-muted">
              <RoleIcon className="size-3.5" aria-hidden />
              {roleLabel} account
            </span>
          </p>
          <h1 className="mt-5 text-balance font-display text-[clamp(2.5rem,6vw,4rem)] font-medium leading-[0.98] tracking-[-0.04em]">
            {editing ? (
              <>
                Keep your details <em className="italic text-accent">fresh.</em>
              </>
            ) : role === 'owner' ? (
              <>
                Tell us about your <em className="italic text-accent">PG.</em>
              </>
            ) : (
              <>
                Tell us a little about <em className="italic text-accent">yourself.</em>
              </>
            )}
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-7 text-muted sm:text-[15px]">
            {editing
              ? 'Update your contact and account details whenever something changes. Your role stays the same.'
              : role === 'owner'
                ? 'A few basics about your business and property help students know who they are talking to. You can edit these later.'
                : 'Your college, year and branch help Roomi show the rooms that make sense for your commute. You can edit these later.'}
          </p>
        </header>

        {welcome ? (
          <div className="mt-6 max-w-xl">
            <FormMessage tone="success">
              Welcome to Roomi. Your new account is ready — finish setting it up below.
            </FormMessage>
          </div>
        ) : null}

        <div className="mt-8 rounded-[2rem] border border-foreground/10 bg-surface/85 p-5 shadow-[0_40px_100px_-48px_rgba(0,0,0,0.9)] backdrop-blur sm:p-8">
          {collegesState !== 'ok' ? (
            <div className="flex flex-col items-start gap-4">
              <span className="grid size-12 place-items-center rounded-full border border-danger/35 bg-danger/10 text-danger">
                <AlertCircle className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-2xl font-medium tracking-[-0.02em]">
                  {collegesState === 'error'
                    ? 'We could not load the college list'
                    : 'No colleges are open for onboarding yet'}
                </h2>
                <p className="mt-2 max-w-lg text-sm leading-7 text-muted">
                  {collegesState === 'error'
                    ? 'Something went wrong on our side while fetching colleges. Try again in a moment — your details have not been lost.'
                    : 'Roomi is not accepting student sign-ups for any campus right now. Please check back soon or reach out to support.'}
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href={editing ? '/onboarding?edit=1' : '/onboarding'}
                  className="inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-dawn"
                >
                  Try again
                </Link>
                <Link
                  href={editing ? profileHref : homeHref}
                  className="inline-flex min-h-12 items-center justify-center rounded-full border border-foreground/25 px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
                >
                  {editing ? 'Back to profile' : 'Back to home'}
                </Link>
              </div>
            </div>
          ) : (
            <OnboardingForm role={role} colleges={colleges} defaults={defaults} editing={editing} />
          )}
        </div>

        {editing ? (
          <div className="mt-5">
            <Link
              href={profileHref}
              className="inline-flex min-h-11 items-center rounded-full px-2 text-sm font-medium text-muted underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              Cancel and go back to profile
            </Link>
          </div>
        ) : (
          <p className="mt-5 text-xs leading-6 text-muted">
            Setting up a {role === 'owner' ? 'PG owner' : 'student'} account? You can change these
            details anytime from your profile.
          </p>
        )}
      </div>
    </div>
  )
}
