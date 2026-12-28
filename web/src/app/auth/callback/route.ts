import { NextResponse, type NextRequest } from 'next/server'

import {
  AUTH_INTENT_COOKIE,
  AUTH_NEXT_COOKIE,
  SIGNUP_ROLE_COOKIE,
  type SignupRoleRequest,
} from '@/lib/auth/constants'
import { resolvePostAuthDestination } from '@/lib/auth/profile'
import { safeNextPath } from '@/lib/auth/redirect'
import { hasSupabaseEnv, publicEnv } from '@/lib/env'
import { hasSupabaseAdminEnv } from '@/lib/env/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createRouteClient } from '@/lib/supabase/route'

export const dynamic = 'force-dynamic'

function clearPendingCookies(response: NextResponse) {
  for (const name of [AUTH_INTENT_COOKIE, AUTH_NEXT_COOKIE, SIGNUP_ROLE_COOKIE]) {
    response.cookies.set(name, '', { path: '/', maxAge: 0 })
  }
  return response
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const code = params.get('code')
  const defaultNext = safeNextPath(request.cookies.get(AUTH_NEXT_COOKIE)?.value, '/dashboard')
  const next = safeNextPath(params.get('next') ?? defaultNext, '/dashboard')

  const failureTarget = new URL('/login', publicEnv.siteUrl || request.url)
  failureTarget.searchParams.set('error', 'oauth')
  if (next !== '/dashboard') failureTarget.searchParams.set('next', next)
  const failure = clearPendingCookies(NextResponse.redirect(failureTarget))

  if (!hasSupabaseEnv || !code) return failure

  const route = createRouteClient(request)
  const { data, error } = await route.supabase.auth.exchangeCodeForSession(code)
  if (error || !data.user) {
    console.error('[auth/callback] OAuth exchange failed:', error?.status)
    return route.applyCookies(failure)
  }

  const requestedRole = request.cookies.get(SIGNUP_ROLE_COOKIE)?.value
  if (
    hasSupabaseAdminEnv &&
    (requestedRole === 'student' || requestedRole === 'owner')
  ) {
    const roleRequest: SignupRoleRequest = requestedRole
    try {
      const { error: roleError } = await createAdminClient().rpc('apply_signup_role_request', {
        p_user_id: data.user.id,
        p_requested_role: roleRequest,
      })
      if (roleError) {
        console.error('[auth/callback] Could not apply signup role request:', roleError.code)
      }
    } catch (roleError) {
      console.error('[auth/callback] Could not apply signup role request:', roleError)
    }
  }

  // A Google sign-in creates a fresh account when the email has no user yet
  // (for example after an account deletion). Send incomplete profiles through
  // onboarding instead of dropping a brand-new account on the dashboard.
  let targetPath = next
  const { data: profile, error: profileError } = await route.supabase
    .from('profiles')
    .select(
      'role, full_name, phone, college_id, college_year, branch, business_name, property_area, property_count',
    )
    .eq('id', data.user.id)
    .maybeSingle<{
      role: 'student' | 'owner' | 'admin'
      full_name: string
      phone: string | null
      college_id: string | null
      college_year: string | null
      branch: string | null
      business_name: string | null
      property_area: string | null
      property_count: number | null
    }>()

  if (profileError) {
    console.error('[auth/callback] Could not load profile:', profileError.code)
  } else {
    targetPath = resolvePostAuthDestination(next, profile)
  }

  const target = new URL(targetPath, publicEnv.siteUrl || request.url)
  const createdAt = Date.parse(data.user.created_at)
  const isNewUser = Number.isFinite(createdAt) && Date.now() - createdAt < 5 * 60 * 1000
  if (targetPath === '/onboarding' && isNewUser) target.searchParams.set('welcome', '1')
  return route.applyCookies(clearPendingCookies(NextResponse.redirect(target)))
}
