import type { InquiryStatus } from '../types/entities'

export const INQUIRY_STATUSES = ['new', 'contacted', 'closed'] as const satisfies readonly InquiryStatus[]

/** Statuses that count as an open inquiry (blocks a duplicate message). */
export const OPEN_INQUIRY_STATUSES = ['new', 'contacted'] as const satisfies readonly InquiryStatus[]

export const INQUIRY_MESSAGE_LIMITS = { min: 10, max: 1000 } as const

export type InquiryStatusTone = 'neutral' | 'warning' | 'accent' | 'success' | 'danger'

export const INQUIRY_STATUS_META: Record<
  InquiryStatus,
  { label: string; tone: InquiryStatusTone; description: string }
> = {
  new: {
    label: 'New',
    tone: 'warning',
    description: 'A student just sent an inquiry. Reply as soon as you can.',
  },
  contacted: {
    label: 'Contacted',
    tone: 'accent',
    description: 'You have followed up with this student.',
  },
  closed: {
    label: 'Closed',
    tone: 'success',
    description: 'This inquiry is closed. No further action is needed.',
  },
}

export function isInquiryStatus(value: unknown): value is InquiryStatus {
  return typeof value === 'string' && (INQUIRY_STATUSES as readonly string[]).includes(value)
}

export function isOpenInquiryStatus(value: unknown): value is InquiryStatus {
  return (
    typeof value === 'string' && (OPEN_INQUIRY_STATUSES as readonly string[]).includes(value)
  )
}

/** The single forward step an owner can take from a status. */
export function nextInquiryStatus(status: InquiryStatus): InquiryStatus | null {
  if (status === 'new') return 'contacted'
  if (status === 'contacted') return 'closed'
  return null
}

export function inquiryStatusMeta(status: string): (typeof INQUIRY_STATUS_META)[InquiryStatus] {
  return isInquiryStatus(status) ? INQUIRY_STATUS_META[status] : INQUIRY_STATUS_META.new
}
