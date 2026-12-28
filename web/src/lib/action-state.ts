import type { z } from 'zod'

export interface ActionState {
  status: 'idle' | 'error' | 'success'
  message?: string
  fieldErrors?: Record<string, string>
  /** Marks a successful submission so forms can reset when appropriate. */
  submittedAt?: number
}

export const initialActionState: ActionState = { status: 'idle' }

export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '')
    if (key && !(key in result)) result[key] = issue.message
  }
  return result
}

export function firstFieldError(error: z.ZodError, field: string) {
  return error.issues.find((issue) => String(issue.path[0] ?? '') === field)?.message
}

/** Safe, non-leaky messages for common Postgres/PostgREST errors. */
export function databaseErrorMessage(
  error: { code?: string; message?: string } | null,
  fallback: string,
) {
  if (!error) return fallback
  if (error.code === '42501') return 'You do not have permission to do that.'
  if (error.code === '23505') return 'That already exists.'
  if (error.code === '23514' || error.code === '22023') {
    return 'Please check the details and try again.'
  }
  return fallback
}

export function formBoolean(formData: FormData, name: string) {
  const value = formData.get(name)
  return value === 'on' || value === 'true' || value === '1'
}
