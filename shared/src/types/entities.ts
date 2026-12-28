import type { ISODateString, UUID } from './common'
import type { Gender } from './listing'

export interface College {
  id: UUID
  name: string
  city: string
  latitude: number
  longitude: number
  is_active: boolean
}

export interface ListingPhoto {
  id: UUID
  listing_id: UUID
  path: string
  display_order: number
  created_at: ISODateString
}

export interface SavedListing {
  user_id: UUID
  listing_id: UUID
  saved_at: ISODateString
}

export interface Review {
  id: UUID
  listing_id: UUID
  reviewer_id: UUID
  rating: number
  comment: string | null
  owner_reply: string | null
  is_flagged: boolean
  created_at: ISODateString
}

export interface Conversation {
  id: UUID
  listing_id: UUID
  student_id: UUID
  owner_id: UUID
  created_at: ISODateString
  last_message_at: ISODateString
}

export interface Message {
  id: UUID
  conversation_id: UUID
  sender_id: UUID
  content: string
  is_read: boolean
  created_at: ISODateString
}

export type NotificationType =
  | 'new_message'
  | 'listing_approved'
  | 'listing_rejected'
  | 'new_review'
  | 'saved_search_match'
  | 'payment_success'
  | 'featured_expiring'
  | 'report_update'

export interface Notification {
  id: UUID
  user_id: UUID
  type: NotificationType
  title: string
  body: string
  link: string | null
  is_read: boolean
  created_at: ISODateString
}

export interface RoommatePost {
  id: UUID
  user_id: UUID
  looking_for: 'Boys' | 'Girls' | 'Any'
  budget_min: number
  budget_max: number
  preferred_area: string
  college_year: string
  branch: string
  description: string
  is_active: boolean
  created_at: ISODateString
}

export type ReportReason =
  'fake_listing' | 'wrong_price' | 'already_rented' | 'rude_owner' | 'scam' | 'other'

export type ReportStatus = 'pending' | 'reviewed' | 'dismissed' | 'actioned'

export interface Report {
  id: UUID
  listing_id: UUID
  reported_by: UUID
  reason: ReportReason
  description: string | null
  status: ReportStatus
  created_at: ISODateString
}

export type PlanType = 'featured_30' | 'featured_90'
export type PaymentStatus = 'created' | 'pending' | 'paid' | 'failed' | 'refunded'

export interface Payment {
  id: UUID
  owner_id: UUID
  listing_id: UUID
  razorpay_order_id: string | null
  razorpay_payment_id: string | null
  amount_paise: number
  status: PaymentStatus
  plan_type: PlanType
  expires_at: ISODateString | null
  created_at: ISODateString
}

export type ListingEventType = 'view' | 'save' | 'contact_click' | 'chat_started' | 'whatsapp_click'

export interface ListingEvent {
  id: UUID
  listing_id: UUID
  user_id: UUID | null
  event_type: ListingEventType
  created_at: ISODateString
}

export type MoveInStatus = 'claimed' | 'confirmed' | 'disputed'

export interface MoveInConfirmation {
  id: UUID
  listing_id: UUID
  student_id: UUID
  owner_id: UUID
  status: MoveInStatus
  created_at: ISODateString
}

export interface SavedSearch {
  id: UUID
  user_id: UUID
  name: string
  area: string | null
  min_rent: number | null
  max_rent: number | null
  gender: Gender | null
  amenities: string[]
  is_active: boolean
  created_at: ISODateString
  updated_at: ISODateString
}

export type EnquiryStatus = 'new' | 'contacted' | 'visited' | 'filled' | 'not_interested'
export type EnquirySource = 'call' | 'whatsapp' | 'message'

export interface Enquiry {
  id: UUID
  listing_id: UUID
  student_id: UUID
  owner_id: UUID
  source: EnquirySource
  status: EnquiryStatus
  student_first_name: string
  student_year: string | null
  created_at: ISODateString
  updated_at: ISODateString
}

export type InquiryStatus = 'new' | 'contacted' | 'closed'

export interface Inquiry {
  id: UUID
  listing_id: UUID
  tenant_id: UUID
  message: string
  status: InquiryStatus
  created_at: ISODateString
  updated_at: ISODateString
}

export type SupportTopic = 'listing' | 'verification' | 'payments' | 'other'

export interface SupportRequest {
  id: UUID
  user_id: UUID
  listing_id: UUID | null
  topic: SupportTopic
  message: string
  status: 'open' | 'resolved'
  created_at: ISODateString
}

export type VerificationStatus = 'not_submitted' | 'pending' | 'verified' | 'rejected'

export interface AdminAuditLog {
  id: UUID
  admin_id: UUID
  action: string
  entity_type: string
  entity_id: string
  metadata: Record<string, unknown> | null
  created_at: ISODateString
}
