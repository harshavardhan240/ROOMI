'use client'

import { useActionState } from 'react'
import { COLLEGE_YEARS } from '@roomi/shared/constants'

import { completeOnboardingAction } from '@/actions/auth'
import { FormField, SelectField } from '@/components/ui/form-field'
import { FormMessage } from '@/components/ui/form-message'
import { initialAuthFormState } from '@/lib/auth/types'

export interface CollegeOption {
  id: string
  name: string
  city: string
}

export interface OnboardingDefaults {
  fullName: string
  phone: string
  collegeId: string
  collegeYear: string
  branch: string
  businessName: string
  propertyArea: string
  propertyCount: string
}

export function OnboardingForm({
  role,
  colleges,
  defaults,
  editing,
}: {
  role: 'student' | 'owner'
  colleges: CollegeOption[]
  defaults: OnboardingDefaults
  editing: boolean
}) {
  const [state, formAction, pending] = useActionState(
    completeOnboardingAction,
    initialAuthFormState,
  )
  const values = state.values

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="editing" value={editing ? 'true' : 'false'} />

      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="onboarding-name"
          name="fullName"
          type="text"
          label="Full name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={80}
          placeholder="Your name"
          defaultValue={values?.fullName ?? defaults.fullName}
          error={state.fieldErrors?.fullName}
        />
        <FormField
          id="onboarding-phone"
          name="phone"
          type="tel"
          label="Mobile number"
          autoComplete="tel"
          inputMode="tel"
          required
          placeholder="98765 43210"
          hint="A 10-digit Indian mobile number. +91 is optional."
          defaultValue={values?.phone ?? defaults.phone}
          error={state.fieldErrors?.phone}
        />
      </div>

      {role === 'student' ? (
        <>
          <SelectField
            id="onboarding-college"
            name="collegeId"
            label="College"
            required
            defaultValue={values?.collegeId ?? defaults.collegeId}
            hint="More campuses join Roomi over time. Pick the one you study at."
            error={state.fieldErrors?.collegeId}
          >
            <option value="" disabled>
              Select your college
            </option>
            {colleges.map((college) => (
              <option key={college.id} value={college.id}>
                {college.name} · {college.city}
              </option>
            ))}
          </SelectField>

          <div className="grid gap-4 sm:grid-cols-[0.8fr_1.2fr]">
            <SelectField
              id="onboarding-year"
              name="collegeYear"
              label="Year of study"
              required
              defaultValue={values?.collegeYear ?? defaults.collegeYear}
              error={state.fieldErrors?.collegeYear}
            >
              <option value="" disabled>
                Select your year
              </option>
              {COLLEGE_YEARS.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </SelectField>
            <FormField
              id="onboarding-branch"
              name="branch"
              type="text"
              label="Branch or department"
              autoComplete="organization"
              required
              minLength={2}
              maxLength={80}
              placeholder="e.g. Computer Science"
              defaultValue={values?.branch ?? defaults.branch}
              error={state.fieldErrors?.branch}
            />
          </div>
        </>
      ) : (
        <>
          <FormField
            id="onboarding-business"
            name="businessName"
            type="text"
            label="PG or business name"
            autoComplete="organization"
            required
            minLength={2}
            maxLength={160}
            placeholder="e.g. Moonlight Residency"
            defaultValue={values?.businessName ?? defaults.businessName}
            error={state.fieldErrors?.businessName}
          />
          <div className="grid gap-4 sm:grid-cols-[1.2fr_0.8fr]">
            <FormField
              id="onboarding-area"
              name="propertyArea"
              type="text"
              label="Property area"
              autoComplete="address-level3"
              required
              minLength={2}
              maxLength={120}
              placeholder="e.g. Ramapuram"
              hint="The neighbourhood where your rooms are."
              defaultValue={values?.propertyArea ?? defaults.propertyArea}
              error={state.fieldErrors?.propertyArea}
            />
            <FormField
              id="onboarding-count"
              name="propertyCount"
              type="number"
              label="Rooms or properties"
              inputMode="numeric"
              required
              min={1}
              max={500}
              placeholder="12"
              hint="A rough count is fine (1–500)."
              defaultValue={values?.propertyCount ?? defaults.propertyCount}
              error={state.fieldErrors?.propertyCount}
            />
          </div>
        </>
      )}

      <div className="flex flex-col gap-3 border-t border-foreground/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-muted">
          You can change these details anytime from account settings.
        </p>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground shadow-[0_18px_44px_-22px_rgba(232,117,87,0.85)] transition-colors hover:bg-dawn disabled:cursor-not-allowed disabled:opacity-65"
        >
          {pending
            ? 'Saving your details…'
            : editing
              ? 'Save changes'
              : role === 'owner'
                ? 'Finish owner setup'
                : 'Finish setup'}
        </button>
      </div>
    </form>
  )
}
