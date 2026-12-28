import { forbidden } from 'next/navigation'

/**
 * Internal target for middleware role denials. Calling forbidden() renders
 * the app's forbidden.tsx boundary with HTTP 403 while keeping the address
 * the person tried to open. Role-guarded pages also call forbidden() directly
 * through requireRole() if a request ever reaches them.
 */
export default function ForbiddenDeniedPage() {
  forbidden()
}
