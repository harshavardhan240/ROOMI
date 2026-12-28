'use client'

import { useActionState, useState } from 'react'
import Link from 'next/link'
import { Send, ShieldCheck } from 'lucide-react'
import { INQUIRY_MESSAGE_LIMITS, inquiryStatusMeta, type Role } from '@roomi/shared/constants'

import { submitInquiryAction } from '@/actions/inquiries'
import { SubmitButton } from '@/components/dashboard/form-controls'
import { Pill, buttonClass } from '@/components/dashboard/ui'
import { FieldError, labelClass } from '@/components/ui/form-field'
import { FormMessage } from '@/components/ui/form-message'
import { formatDate } from '@/lib/format'
import { INITIAL_SUBMIT_INQUIRY_STATE, type InquirySummary } from '@/lib/inquiry'

export interface InquiryCtaProps {
  listingId: string
  listingTitle: string
  available: boolean
  viewerRole: Role | null
  isListingOwner: boolean
  openInquiry: InquirySummary | null
}

function SentInquiry({ inquiry }: { inquiry: InquirySummary }) {
  const meta = inquiryStatusMeta(inquiry.status)
  return (
    <div className="space-y-3">
      <FormMessage tone="success">
        <p className="font-semibold">Inquiry sent</p>
        <p className="text-xs leading-5">The owner will be in touch.</p>
      </FormMessage>
      <div className="rounded-2xl border border-foreground/10 bg-background/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Pill tone={meta.tone}>{meta.label}</Pill>
          <span className="text-[11px] text-muted">Sent {formatDate(inquiry.createdAt)}</span>
        </div>
        <p className="mt-2 whitespace-pre-line break-words text-xs leading-6 text-foreground/85">
          {inquiry.message}
        </p>
      </div>
    </div>
  )
}

/**
 * Listing detail inquiry slot (Part 6.3 A8 / Part 6.3B B3).
 *
 * Async only: students send one open message per listing, visitors get a login
 * link that returns to this page, and no owner phone/email is ever rendered.
 * Once an open inquiry exists it is shown as "Inquiry sent" instead of a form.
 */
export function InquiryCta({
  listingId,
  listingTitle,
  available,
  viewerRole,
  isListingOwner,
  openInquiry,
}: InquiryCtaProps) {
  const [state, formAction, pending] = useActionState(
    submitInquiryAction,
    INITIAL_SUBMIT_INQUIRY_STATE,
  )
  const [message, setMessage] = useState('')
  const fieldErrors = state.fieldErrors ?? {}
  const sentInquiry = state.inquiry ?? openInquiry
  const messageId = `inquiry-message-${listingId}`
  const hintId = `${messageId}-hint`
  const counterId = `${messageId}-counter`
  const errorId = `${messageId}-error`

  if (isListingOwner) {
    return (
      <div className="space-y-3">
        <FormMessage tone="info">
          This is your listing. Students see the inquiry form here.
        </FormMessage>
        <div className="flex flex-wrap gap-2">
          <Link href={`/owner/listings/${listingId}`} className={buttonClass('secondary')}>
            Manage listing
          </Link>
          <Link href="/owner/inquiries" className={buttonClass('ghost')}>
            View inquiries
          </Link>
        </div>
      </div>
    )
  }

  if (!available) {
    return (
      <FormMessage tone="info">
        This room is currently unavailable. Inquiries are closed — browse other rooms or check back
        later.
      </FormMessage>
    )
  }

  if (!viewerRole) {
    return (
      <div className="space-y-3">
        <FormMessage tone="info">
          Sign in with a student account to send an inquiry, save this room and leave a review.
        </FormMessage>
        <Link
          href={`/login?next=${encodeURIComponent(`/listings/${listingId}`)}`}
          className={buttonClass('primary', 'w-full')}
        >
          Sign in to inquire
        </Link>
      </div>
    )
  }

  if (viewerRole !== 'student') {
    return (
      <FormMessage tone="info">
        Inquiries are available to student accounts only.
      </FormMessage>
    )
  }

  if (sentInquiry) {
    return <SentInquiry inquiry={sentInquiry} />
  }

  const describedBy = [hintId, counterId, fieldErrors.message ? errorId : null]
    .filter(Boolean)
    .join(' ')

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="listingId" value={listingId} />
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}

      <div>
        <label htmlFor={messageId} className={labelClass}>
          Message to owner
        </label>
        <textarea
          id={messageId}
          name="message"
          required
          minLength={INQUIRY_MESSAGE_LIMITS.min}
          maxLength={INQUIRY_MESSAGE_LIMITS.max}
          rows={4}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          disabled={pending}
          placeholder={`Hi, is “${listingTitle}” available from next month? I am a second-year student…`}
          aria-invalid={fieldErrors.message ? true : undefined}
          aria-describedby={describedBy}
          className="mt-2 min-h-28 w-full rounded-3xl border border-foreground/15 bg-background/60 px-5 py-3.5 text-sm leading-6 text-foreground placeholder:text-muted/60 transition-colors focus:border-accent aria-[invalid=true]:border-danger/70 disabled:opacity-60"
        />
        <div className="mt-1.5 flex items-start justify-between gap-3 px-2 text-xs leading-5 text-muted">
          <span id={hintId}>
            Share your move-in date, budget or questions. The owner only sees your name and message.
          </span>
          <span id={counterId} aria-live="polite" className="shrink-0 tabular-nums">
            {message.length} / {INQUIRY_MESSAGE_LIMITS.max}
          </span>
        </div>
        <FieldError id={errorId} message={fieldErrors.message} />
      </div>

      <SubmitButton className="w-full" pendingLabel="Sending…" disabled={pending}>
        <Send className="size-3.5" aria-hidden />
        Send inquiry
      </SubmitButton>
      <p className="flex items-start gap-1.5 text-[11px] leading-5 text-muted">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden />
        Your phone number and email stay private. No contact details are shared.
      </p>
    </form>
  )
}
