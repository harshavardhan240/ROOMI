'use client'

import { useActionState, useEffect, useRef } from 'react'
import { LifeBuoy, ShieldCheck } from 'lucide-react'
import {
  REPORT_REASONS,
  SUPPORT_TOPICS,
  SUPPORT_TOPIC_LABELS,
  type ReportReason,
  type SupportTopic,
} from '@roomi/shared/constants'

import { reportListingAction } from '@/actions/student'
import {
  createSupportRequestAction,
  requestVerificationAction,
} from '@/actions/owner'
import { SubmitButton } from '@/components/dashboard/form-controls'
import { FieldError, inputClass, labelClass } from '@/components/ui/form-field'
import { FormMessage } from '@/components/ui/form-message'
import { initialActionState } from '@/lib/action-state'

function textareaClass(invalid?: boolean) {
  return `mt-2 min-h-28 w-full rounded-3xl border ${
    invalid ? 'border-danger/70' : 'border-foreground/15'
  } bg-background/60 px-5 py-3.5 text-sm leading-6 text-foreground placeholder:text-muted/60 focus:border-accent`
}

export function SupportRequestForm({
  listings,
}: {
  listings: Array<{ id: string; title: string }>
}) {
  const [state, formAction] = useActionState(createSupportRequestAction, initialActionState)
  const formRef = useRef<HTMLFormElement>(null)
  const errors = state.fieldErrors ?? {}

  useEffect(() => {
    if (state.status === 'success') formRef.current?.reset()
  }, [state.submittedAt, state.status])

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}
      {state.status === 'success' && state.message ? (
        <FormMessage tone="success">{state.message}</FormMessage>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="support-topic" className={labelClass}>
            What do you need help with?
          </label>
          <select
            id="support-topic"
            name="topic"
            defaultValue="listing"
            aria-invalid={errors.topic ? true : undefined}
            className={`${inputClass} mt-2`}
          >
            {SUPPORT_TOPICS.map((topic: SupportTopic) => (
              <option key={topic} value={topic}>
                {SUPPORT_TOPIC_LABELS[topic]}
              </option>
            ))}
          </select>
          <FieldError id="support-topic-error" message={errors.topic} />
        </div>
        <div>
          <label htmlFor="support-listing" className={labelClass}>
            Related listing <span className="text-muted">(optional)</span>
          </label>
          <select
            id="support-listing"
            name="listingId"
            defaultValue=""
            aria-invalid={errors.listingId ? true : undefined}
            className={`${inputClass} mt-2`}
          >
            <option value="">Not about one listing</option>
            {listings.map((listing) => (
              <option key={listing.id} value={listing.id}>
                {listing.title}
              </option>
            ))}
          </select>
          <FieldError id="support-listing-error" message={errors.listingId} />
        </div>
      </div>

      <div>
        <label htmlFor="support-message" className={labelClass}>
          Message for the Roomi team
        </label>
        <textarea
          id="support-message"
          name="message"
          required
          minLength={10}
          maxLength={2000}
          rows={4}
          placeholder="Tell us what happened or what you need."
          aria-invalid={errors.message ? true : undefined}
          className={textareaClass(Boolean(errors.message))}
        />
        <FieldError id="support-message-error" message={errors.message} />
      </div>

      <SubmitButton variant="secondary" pendingLabel="Sending…">
        <LifeBuoy className="size-3.5" aria-hidden />
        Contact Roomi support
      </SubmitButton>
    </form>
  )
}

export function VerificationRequestForm({
  status,
}: {
  status: 'not_submitted' | 'pending' | 'verified' | 'rejected'
}) {
  const [state, formAction] = useActionState(requestVerificationAction, initialActionState)
  const errors = state.fieldErrors ?? {}

  if (status === 'verified') {
    return (
      <FormMessage tone="success">
        Your owner identity is verified. Verified badges appear on your live listings.
      </FormMessage>
    )
  }

  return (
    <form action={formAction} className="space-y-4">
      {status === 'pending' ? (
        <FormMessage tone="info">
          Your verification visit is pending. Roomi will contact you to schedule it.
        </FormMessage>
      ) : null}
      {status === 'rejected' ? (
        <FormMessage>
          The last verification visit could not be completed. You can request another visit below.
        </FormMessage>
      ) : null}
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}
      {state.status === 'success' && state.message ? (
        <FormMessage tone="success">{state.message}</FormMessage>
      ) : null}

      <div>
        <label htmlFor="verification-message" className={labelClass}>
          Note for the verification team <span className="text-muted">(optional)</span>
        </label>
        <textarea
          id="verification-message"
          name="message"
          rows={3}
          maxLength={2000}
          placeholder="Best time to visit, landmark, gate instructions…"
          aria-invalid={errors.message ? true : undefined}
          className={textareaClass(Boolean(errors.message))}
        />
        <FieldError id="verification-message-error" message={errors.message} />
      </div>

      <SubmitButton variant="secondary" pendingLabel="Requesting…">
        <ShieldCheck className="size-3.5" aria-hidden />
        {status === 'pending' ? 'Send an update' : 'Request verification visit'}
      </SubmitButton>
    </form>
  )
}

export function SafetyReportForm({
  listings,
  defaultListingId,
}: {
  listings: Array<{ id: string; title: string }>
  defaultListingId?: string
}) {
  const [state, formAction] = useActionState(reportListingAction, initialActionState)
  const errors = state.fieldErrors ?? {}

  return (
    <form action={formAction} className="space-y-4">
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}
      {state.status === 'success' && state.message ? (
        <FormMessage tone="success">{state.message}</FormMessage>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="report-listing" className={labelClass}>
            Listing
          </label>
          <select
            id="report-listing"
            name="listingId"
            required
            defaultValue={defaultListingId ?? ''}
            aria-invalid={errors.listingId ? true : undefined}
            className={`${inputClass} mt-2`}
          >
            <option value="" disabled>
              Choose a listing
            </option>
            {listings.map((listing) => (
              <option key={listing.id} value={listing.id}>
                {listing.title}
              </option>
            ))}
          </select>
          <FieldError id="report-listing-error" message={errors.listingId} />
        </div>
        <div>
          <label htmlFor="report-reason" className={labelClass}>
            What is wrong?
          </label>
          <select
            id="report-reason"
            name="reason"
            required
            defaultValue=""
            aria-invalid={errors.reason ? true : undefined}
            className={`${inputClass} mt-2`}
          >
            <option value="" disabled>
              Choose a reason
            </option>
            {REPORT_REASONS.map((reason: { value: ReportReason; label: string }) => (
              <option key={reason.value} value={reason.value}>
                {reason.label}
              </option>
            ))}
          </select>
          <FieldError id="report-reason-error" message={errors.reason} />
        </div>
      </div>

      <div>
        <label htmlFor="report-description" className={labelClass}>
          Details <span className="text-muted">(optional)</span>
        </label>
        <textarea
          id="report-description"
          name="description"
          rows={4}
          maxLength={1000}
          placeholder="What did you notice? Do not include personal phone numbers."
          aria-invalid={errors.description ? true : undefined}
          className={textareaClass(Boolean(errors.description))}
        />
        <FieldError id="report-description-error" message={errors.description} />
      </div>

      <SubmitButton variant="secondary" pendingLabel="Sending report…">
        Send report to Roomi
      </SubmitButton>
    </form>
  )
}
