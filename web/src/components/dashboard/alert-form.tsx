'use client'

import { useActionState, useEffect, useRef } from 'react'
import { BellPlus, Save } from 'lucide-react'
import {
  AMENITIES,
  GENDERS,
  PRICE_LIMITS,
  type Gender,
} from '@roomi/shared/constants'

import { saveAlertAction } from '@/actions/student'
import { SubmitButton } from '@/components/dashboard/form-controls'
import { FieldError, inputClass, labelClass } from '@/components/ui/form-field'
import { FormMessage } from '@/components/ui/form-message'
import { initialActionState } from '@/lib/action-state'

export interface AlertFormValues {
  id?: string
  name: string
  area: string
  minRent: string
  maxRent: string
  gender: Gender | ''
  amenities: string[]
}

export function AlertForm({
  mode = 'create',
  initial,
}: {
  mode?: 'create' | 'edit'
  initial?: AlertFormValues
}) {
  const [state, formAction] = useActionState(saveAlertAction, initialActionState)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state.status === 'success' && formRef.current) {
      formRef.current.reset()
    }
  }, [state.submittedAt, state.status])

  const errors = state.fieldErrors ?? {}

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      {initial?.id ? <input type="hidden" name="searchId" value={initial.id} /> : null}
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}
      {state.status === 'success' && state.message ? (
        <FormMessage tone="success">{state.message}</FormMessage>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`alert-name-${mode}-${initial?.id ?? 'new'}`} className={labelClass}>
            Alert name
          </label>
          <input
            id={`alert-name-${mode}-${initial?.id ?? 'new'}`}
            name="name"
            type="text"
            required
            maxLength={80}
            defaultValue={initial?.name ?? ''}
            placeholder="e.g. Girls PG near campus under 12,000"
            aria-invalid={errors.name ? true : undefined}
            className={`${inputClass} mt-2`}
          />
          <FieldError id={`alert-name-error-${mode}-${initial?.id ?? 'new'}`} message={errors.name} />
        </div>
        <div>
          <label htmlFor={`alert-area-${mode}-${initial?.id ?? 'new'}`} className={labelClass}>
            Area <span className="text-muted">(optional)</span>
          </label>
          <input
            id={`alert-area-${mode}-${initial?.id ?? 'new'}`}
            name="area"
            type="text"
            maxLength={80}
            defaultValue={initial?.area ?? ''}
            placeholder="Ramapuram, Porur, Guindy…"
            aria-invalid={errors.area ? true : undefined}
            className={`${inputClass} mt-2`}
          />
          <FieldError id={`alert-area-error-${mode}-${initial?.id ?? 'new'}`} message={errors.area} />
        </div>
        <div>
          <label htmlFor={`alert-min-${mode}-${initial?.id ?? 'new'}`} className={labelClass}>
            Minimum rent <span className="text-muted">(optional)</span>
          </label>
          <input
            id={`alert-min-${mode}-${initial?.id ?? 'new'}`}
            name="minRent"
            type="number"
            inputMode="numeric"
            min={PRICE_LIMITS.minRent}
            max={PRICE_LIMITS.maxRent}
            step={PRICE_LIMITS.rentStep}
            defaultValue={initial?.minRent ?? ''}
            placeholder="5000"
            aria-invalid={errors.minRent ? true : undefined}
            className={`${inputClass} mt-2`}
          />
          <FieldError id={`alert-min-error-${mode}-${initial?.id ?? 'new'}`} message={errors.minRent} />
        </div>
        <div>
          <label htmlFor={`alert-max-${mode}-${initial?.id ?? 'new'}`} className={labelClass}>
            Maximum rent <span className="text-muted">(optional)</span>
          </label>
          <input
            id={`alert-max-${mode}-${initial?.id ?? 'new'}`}
            name="maxRent"
            type="number"
            inputMode="numeric"
            min={PRICE_LIMITS.minRent}
            max={PRICE_LIMITS.maxRent}
            step={PRICE_LIMITS.rentStep}
            defaultValue={initial?.maxRent ?? ''}
            placeholder="12000"
            aria-invalid={errors.maxRent ? true : undefined}
            className={`${inputClass} mt-2`}
          />
          <FieldError id={`alert-max-error-${mode}-${initial?.id ?? 'new'}`} message={errors.maxRent} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor={`alert-gender-${mode}-${initial?.id ?? 'new'}`} className={labelClass}>
            Gender preference <span className="text-muted">(optional)</span>
          </label>
          <select
            id={`alert-gender-${mode}-${initial?.id ?? 'new'}`}
            name="gender"
            defaultValue={initial?.gender ?? ''}
            aria-invalid={errors.gender ? true : undefined}
            className={`${inputClass} mt-2`}
          >
            <option value="">Any</option>
            {GENDERS.map((gender) => (
              <option key={gender} value={gender}>
                {gender}
              </option>
            ))}
          </select>
          <FieldError id={`alert-gender-error-${mode}-${initial?.id ?? 'new'}`} message={errors.gender} />
        </div>
      </div>

      <fieldset>
        <legend className={labelClass}>Amenities that matter</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {AMENITIES.map((amenity) => {
            const id = `alert-amenity-${mode}-${initial?.id ?? 'new'}-${amenity.key}`
            return (
              <label
                key={amenity.key}
                htmlFor={id}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-foreground/15 bg-background/40 px-4 text-xs font-medium text-foreground/90 transition-colors has-[:checked]:border-accent/50 has-[:checked]:bg-accent/10 has-[:checked]:text-accent-strong"
              >
                <input
                  id={id}
                  type="checkbox"
                  name="amenities"
                  value={amenity.key}
                  defaultChecked={initial?.amenities.includes(amenity.key)}
                  className="size-4 accent-[var(--accent)]"
                />
                {amenity.label}
              </label>
            )
          })}
        </div>
      </fieldset>

      <SubmitButton variant={mode === 'edit' ? 'secondary' : 'primary'}>
        {mode === 'edit' ? (
          <Save className="size-3.5" aria-hidden />
        ) : (
          <BellPlus className="size-3.5" aria-hidden />
        )}
        {mode === 'edit' ? 'Save changes' : 'Create alert'}
      </SubmitButton>
    </form>
  )
}
