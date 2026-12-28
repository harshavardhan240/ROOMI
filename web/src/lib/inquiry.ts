import type { InquiryStatus } from '@roomi/shared/constants'

import type { ActionState } from '@/lib/action-state'

/** Safe inquiry shape passed to the listing detail CTA (no owner contact data). */
export interface InquirySummary {
  id: string
  status: InquiryStatus
  message: string
  createdAt: string
}

export interface SubmitInquiryState extends ActionState {
  inquiry?: InquirySummary
}

export const INITIAL_SUBMIT_INQUIRY_STATE: SubmitInquiryState = { status: 'idle' }

export const INQUIRY_SUCCESS_MESSAGE = 'Inquiry sent. The owner will be in touch.'

export const INQUIRY_DUPLICATE_MESSAGE =
  'You already have an open inquiry for this room. The owner will be in touch.'

export const INQUIRY_UNAVAILABLE_MESSAGE =
  'This room is currently unavailable for inquiries.'

export const INQUIRY_NOT_FOUND_MESSAGE = 'This room is no longer available.'

export const INQUIRY_OWN_LISTING_MESSAGE = 'You cannot send an inquiry for your own listing.'

export const INQUIRY_SEND_ERROR_MESSAGE =
  'We could not send your inquiry. Please try again.'
