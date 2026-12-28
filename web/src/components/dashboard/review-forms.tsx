'use client'

import { useActionState } from 'react'
import { Flag, MessageSquareReply, PencilLine, Star } from 'lucide-react'
import { REPORT_REASONS } from '@roomi/shared/constants'

import {
  createReviewAction,
  updateReviewAction,
} from '@/actions/student'
import { replyToReviewAction, reportReviewAction } from '@/actions/owner'
import { SubmitButton } from '@/components/dashboard/form-controls'
import { FieldError, inputClass, labelClass } from '@/components/ui/form-field'
import { FormMessage } from '@/components/ui/form-message'
import { initialActionState } from '@/lib/action-state'

const RATING_OPTIONS = [5, 4, 3, 2, 1] as const

function RatingSelect({
  id,
  name,
  defaultValue,
}: {
  id: string
  name: string
  defaultValue?: number
}) {
  return (
    <select id={id} name={name} defaultValue={String(defaultValue ?? 5)} className={`${inputClass} mt-2`}>
      {RATING_OPTIONS.map((value) => (
        <option key={value} value={value}>
          {value} star{value === 1 ? '' : 's'}
        </option>
      ))}
    </select>
  )
}

export function CreateReviewForm({ listingId }: { listingId: string }) {
  const [state, formAction] = useActionState(createReviewAction, initialActionState)
  const errors = state.fieldErrors ?? {}

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="listingId" value={listingId} />
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}
      {state.status === 'success' && state.message ? (
        <FormMessage tone="success">{state.message}</FormMessage>
      ) : null}

      <div>
        <label htmlFor={`review-rating-${listingId}`} className={labelClass}>
          Your rating
        </label>
        <RatingSelect id={`review-rating-${listingId}`} name="rating" />
        <FieldError id={`review-rating-error-${listingId}`} message={errors.rating} />
      </div>
      <div>
        <label htmlFor={`review-comment-${listingId}`} className={labelClass}>
          Your review
        </label>
        <textarea
          id={`review-comment-${listingId}`}
          name="comment"
          required
          minLength={10}
          maxLength={2000}
          rows={4}
          placeholder="What should other students know about this room and owner?"
          aria-invalid={errors.comment ? true : undefined}
          className="mt-2 w-full rounded-3xl border border-foreground/15 bg-background/60 px-5 py-3.5 text-sm leading-6 text-foreground placeholder:text-muted/60 focus:border-accent"
        />
        <FieldError id={`review-comment-error-${listingId}`} message={errors.comment} />
      </div>
      <SubmitButton variant="secondary">
        <Star className="size-3.5" aria-hidden />
        Publish review
      </SubmitButton>
    </form>
  )
}

export function EditReviewForm({
  reviewId,
  rating,
  comment,
  onDoneHref,
}: {
  reviewId: string
  rating: number
  comment: string
  onDoneHref: string
}) {
  const [state, formAction] = useActionState(updateReviewAction, initialActionState)
  const errors = state.fieldErrors ?? {}

  return (
    <form action={formAction} className="mt-4 space-y-4">
      <input type="hidden" name="reviewId" value={reviewId} />
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}
      {state.status === 'success' && state.message ? (
        <FormMessage tone="success">{state.message}</FormMessage>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
        <div>
          <label htmlFor={`edit-rating-${reviewId}`} className={labelClass}>
            Rating
          </label>
          <RatingSelect id={`edit-rating-${reviewId}`} name="rating" defaultValue={rating} />
          <FieldError id={`edit-rating-error-${reviewId}`} message={errors.rating} />
        </div>
        <div>
          <label htmlFor={`edit-comment-${reviewId}`} className={labelClass}>
            Review
          </label>
          <textarea
            id={`edit-comment-${reviewId}`}
            name="comment"
            required
            minLength={10}
            maxLength={2000}
            rows={3}
            defaultValue={comment}
            aria-invalid={errors.comment ? true : undefined}
            className="mt-2 w-full rounded-3xl border border-foreground/15 bg-background/60 px-5 py-3.5 text-sm leading-6 text-foreground focus:border-accent"
          />
          <FieldError id={`edit-comment-error-${reviewId}`} message={errors.comment} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton variant="secondary">
          <PencilLine className="size-3.5" aria-hidden />
          Save review
        </SubmitButton>
        <a href={onDoneHref} className="text-xs font-semibold text-muted underline underline-offset-4 hover:text-foreground">
          Cancel
        </a>
      </div>
    </form>
  )
}

export function OwnerReviewReplyForm({
  reviewId,
  reply,
}: {
  reviewId: string
  reply: string | null
}) {
  const [state, formAction] = useActionState(replyToReviewAction, initialActionState)
  const errors = state.fieldErrors ?? {}

  return (
    <form action={formAction} className="mt-3 space-y-3">
      <input type="hidden" name="reviewId" value={reviewId} />
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}
      {state.status === 'success' && state.message ? (
        <FormMessage tone="success">{state.message}</FormMessage>
      ) : null}
      <label htmlFor={`reply-${reviewId}`} className={labelClass}>
        {reply ? 'Update your public reply' : 'Reply publicly'}
      </label>
      <textarea
        id={`reply-${reviewId}`}
        name="reply"
        required
        minLength={2}
        maxLength={2000}
        rows={2}
        defaultValue={reply ?? ''}
        placeholder="Thanks for the feedback…"
        aria-invalid={errors.reply ? true : undefined}
        className="w-full rounded-3xl border border-foreground/15 bg-background/60 px-5 py-3 text-sm leading-6 text-foreground placeholder:text-muted/60 focus:border-accent"
      />
      <FieldError id={`reply-error-${reviewId}`} message={errors.reply} />
      <SubmitButton variant="secondary" pendingLabel="Publishing…">
        <MessageSquareReply className="size-3.5" aria-hidden />
        {reply ? 'Update reply' : 'Publish reply'}
      </SubmitButton>
    </form>
  )
}

export function ReportReviewForm({ reviewId }: { reviewId: string }) {
  const [state, formAction] = useActionState(reportReviewAction, initialActionState)
  const errors = state.fieldErrors ?? {}

  return (
    <details className="mt-3 rounded-2xl border border-foreground/10 bg-background/30 px-4 py-3">
      <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-foreground">
        Report this review as abusive
      </summary>
      <form action={formAction} className="mt-4 space-y-3">
        <input type="hidden" name="reviewId" value={reviewId} />
        {state.status === 'error' && state.message ? (
          <FormMessage>{state.message}</FormMessage>
        ) : null}
        {state.status === 'success' && state.message ? (
          <FormMessage tone="success">{state.message}</FormMessage>
        ) : null}
        <div>
          <label htmlFor={`report-reason-${reviewId}`} className={labelClass}>
            Reason
          </label>
          <select
            id={`report-reason-${reviewId}`}
            name="reason"
            defaultValue=""
            required
            aria-invalid={errors.reason ? true : undefined}
            className={`${inputClass} mt-2`}
          >
            <option value="" disabled>
              Choose a reason
            </option>
            {REPORT_REASONS.map((reason) => (
              <option key={reason.value} value={reason.value}>
                {reason.label}
              </option>
            ))}
          </select>
          <FieldError id={`report-reason-error-${reviewId}`} message={errors.reason} />
        </div>
        <div>
          <label htmlFor={`report-details-${reviewId}`} className={labelClass}>
            Details <span className="text-muted">(optional)</span>
          </label>
          <textarea
            id={`report-details-${reviewId}`}
            name="description"
            rows={2}
            maxLength={1000}
            className="mt-2 w-full rounded-3xl border border-foreground/15 bg-background/60 px-5 py-3 text-sm leading-6 text-foreground focus:border-accent"
          />
        </div>
        <SubmitButton variant="danger" pendingLabel="Sending…">
          <Flag className="size-3.5" aria-hidden />
          Report review
        </SubmitButton>
      </form>
    </details>
  )
}
