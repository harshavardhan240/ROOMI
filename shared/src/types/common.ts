export type UUID = string
export type ISODateString = string

export interface Paginated<T> {
  items: T[]
  nextCursor: string | null
}

export interface ApiError {
  code: string
  message: string
  fieldErrors?: Record<string, string[]>
}

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: ApiError }
