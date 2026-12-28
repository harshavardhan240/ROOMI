import { NextResponse, type NextRequest } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'

import {
  AUTH_INTENT_COOKIE,
  AUTH_PENDING_COOKIES,
  PASSWORD_RESET_EMAIL_COOKIE,
  RECOVERY_COOKIE,
  RECOVERY_COOKIE_OPTIONS,
} from '@/lib/auth/constants'
import { safeNextPath } from '@/lib/auth/redirect'
import { hasSupabaseEnv, publicEnv } from '@/lib/env'
import { createRouteClient } from '@/lib/supabase/route'

export const dynamic = 'force-dynamic'

const OTP_TYPES: ReadonlyArray<EmailOtpType> = [
  'signup',
  'recovery',
  'invite',
  'magiclink',
  'email',
  'email_change',
]

function clearPendingCookies(response: NextResponse) {
  for (const name of [...AUTH_PENDING_COOKIES, RECOVERY_COOKIE, PASSWORD_RESET_EMAIL_COOKIE]) {
    response.cookies.set(name, '', { path: '/', maxAge: 0 })
  }
  return response
}

function failureRedirect(request: NextRequest, nextPath?: string) {
  const target = new URL('/login', publicEnv.siteUrl || request.url)
  target.searchParams.set('error', 'auth-link')
  if (nextPath && nextPath !== '/login') target.searchParams.set('next', nextPath)
  return clearPendingCookies(NextResponse.redirect(target))
}

export async function GET(request: NextRequest) {
  if (!hasSupabaseEnv) return failureRedirect(request)

  const params = request.nextUrl.searchParams
  const code = params.get('code')
  const tokenHash = params.get('token_hash')
  const typeParam = params.get('type')
  const intent = request.cookies.get(AUTH_INTENT_COOKIE)?.value
  const explicitNext = params.get('next')
  const cookieNext = request.cookies.get('roomi_auth_next')?.value
  const isRecovery = typeParam === 'recovery' || intent === 'recovery'
  const defaultNext = isRecovery ? '/reset-password' : '/onboarding'
  const next = safeNextPath(explicitNext ?? cookieNext, defaultNext)

  if (!code && !tokenHash) return failureRedirect(request, next)

  const route = createRouteClient(request)
  let authError = null

  if (code) {
    const { error } = await route.supabase.auth.exchangeCodeForSession(code)
    authError = error
  } else if (tokenHash && typeParam && OTP_TYPES.includes(typeParam as EmailOtpType)) {
    const { error } = await route.supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: typeParam as EmailOtpType,
    })
    authError = error
  } else {
    return failureRedirect(request, next)
  }

  if (authError) {
    console.error('[auth/confirm] Link verification failed:', authError.status)
    return route.applyCookies(failureRedirect(request, next))
  }

  const target = new URL(next, publicEnv.siteUrl || request.url)
  const response = clearPendingCookies(NextResponse.redirect(target))
  // The recovery marker lets /reset-password know the session came from an
  // emailed reset link, not from a normal signed-in session.
  if (isRecovery && next === '/reset-password') {
    response.cookies.set(RECOVERY_COOKIE, '1', RECOVERY_COOKIE_OPTIONS)
  }
  return route.applyCookies(response)
}
