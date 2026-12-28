const DEFAULT_NEXT = '/dashboard'

export type UserRole = 'student' | 'owner' | 'admin'

/** The home screen for each signed-in role. */
export function roleHomePath(role: UserRole | string | null | undefined): string {
  if (role === 'admin') return '/admin'
  if (role === 'owner') return '/owner'
  return '/student'
}

/**
 * Returns a safe same-origin relative path for post-auth redirects. Rejects
 * absolute URLs, protocol-relative URLs, backslashes, control characters and
 * encoded variants that could turn into an open redirect.
 */
export function safeNextPath(value: unknown, fallback = DEFAULT_NEXT): string {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 2048) return fallback
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return fallback
  if (trimmed.includes('\\') || /[\u0000-\u001f\u007f]/.test(trimmed)) return fallback

  try {
    const base = 'http://roomi.local'
    const url = new URL(trimmed, base)
    if (url.origin !== base) return fallback

    let decoded = url.pathname
    try {
      decoded = decodeURIComponent(url.pathname)
    } catch {
      return fallback
    }
    if (decoded.startsWith('//') || decoded.includes('\\')) return fallback

    if (url.pathname === '/login' || url.pathname === '/signup') return fallback

    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return fallback
  }
}

/** Paths that always require an authenticated user. */
export const AUTH_REQUIRED_PREFIXES = [
  '/dashboard',
  '/student',
  '/owner',
  '/saved',
  '/chat',
  '/profile',
  '/add-listing',
  '/admin',
  '/onboarding',
] as const

/** Student-only pages. */
export const STUDENT_ONLY_PREFIXES = ['/student'] as const

/** Owner-only pages. */
export const OWNER_ONLY_PREFIXES = ['/owner', '/add-listing'] as const

/** Admin-only pages. */
export const ADMIN_ONLY_PREFIXES = ['/admin'] as const

export function matchesPathPrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

export function isAuthRequiredPath(pathname: string) {
  return AUTH_REQUIRED_PREFIXES.some((prefix) => matchesPathPrefix(pathname, prefix))
}

export function isStudentOnlyPath(pathname: string) {
  return STUDENT_ONLY_PREFIXES.some((prefix) => matchesPathPrefix(pathname, prefix))
}

export function isOwnerOnlyPath(pathname: string) {
  return OWNER_ONLY_PREFIXES.some((prefix) => matchesPathPrefix(pathname, prefix))
}

export function isAdminOnlyPath(pathname: string) {
  return ADMIN_ONLY_PREFIXES.some((prefix) => matchesPathPrefix(pathname, prefix))
}

export function isAuthEntryPath(pathname: string) {
  return pathname === '/login' || pathname === '/signup'
}
