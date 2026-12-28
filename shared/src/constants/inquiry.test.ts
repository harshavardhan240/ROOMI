import { describe, expect, it } from 'vitest'

import {
  INQUIRY_STATUSES,
  INQUIRY_MESSAGE_LIMITS,
  inquiryStatusMeta,
  isInquiryStatus,
  isOpenInquiryStatus,
  nextInquiryStatus,
} from './inquiry'

describe('inquiry helpers', () => {
  it('exposes the new, contacted and closed statuses', () => {
    expect(INQUIRY_STATUSES).toEqual(['new', 'contacted', 'closed'])
    expect(INQUIRY_MESSAGE_LIMITS).toEqual({ min: 10, max: 1000 })
  })

  it('treats new and contacted as open and closed as not open', () => {
    expect(isOpenInquiryStatus('new')).toBe(true)
    expect(isOpenInquiryStatus('contacted')).toBe(true)
    expect(isOpenInquiryStatus('closed')).toBe(false)
    expect(isOpenInquiryStatus(null)).toBe(false)
    expect(isOpenInquiryStatus('visited')).toBe(false)
  })

  it('walks new -> contacted -> closed exactly once', () => {
    expect(nextInquiryStatus('new')).toBe('contacted')
    expect(nextInquiryStatus('contacted')).toBe('closed')
    expect(nextInquiryStatus('closed')).toBeNull()
  })

  it('guards unknown statuses and falls back to the new meta', () => {
    expect(isInquiryStatus('contacted')).toBe(true)
    expect(isInquiryStatus('pending')).toBe(false)
    expect(inquiryStatusMeta('closed').label).toBe('Closed')
    expect(inquiryStatusMeta('something-else').label).toBe('New')
  })
})
