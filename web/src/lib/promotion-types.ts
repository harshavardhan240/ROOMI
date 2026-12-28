export interface PromotionOrderPayload {
  keyId: string
  orderId: string
  amountPaise: number
  planLabel: string
  description: string
  listingTitle: string
  prefill: { name: string; email: string }
}

export interface PromotionState {
  status: 'idle' | 'error' | 'success'
  message?: string
  order?: PromotionOrderPayload
}
