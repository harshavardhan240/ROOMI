import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

import { AUTH_INTENT_COOKIE, AUTH_PENDING_COOKIES } from '@/lib/auth/constants'
import {
  isAdminOnlyPath,
  isAuthEntryPath,
  isAuthRequiredPath,
  isOwnerOnlyPath,
  isStudentOnlyPath,
  safeNextPath,
} from '@/lib/auth/redirect'
import { hasSupabaseEnv, publicEnv } from '@/lib/env'

function copyCookies(source: NextResponse, target: NextResponse) {
  for (const cookie of source.cookies.getAll()) {
    target.cookies.set(cookie)
  }
  return target
}

function loginRedirect(request: NextRequest, response: NextResponse) {
  const url = request.nextUrl.clone()
  const next = `${request.nextUrl.pathname}${request.nextUrl.search}`
  url.pathname = '/login'
  url.search = ''
  url.searchParams.set('next', safeNextPath(next))
  return copyCookies(response, NextResponse.redirect(url))
}

function profileErrorRedirect(request: NextRequest, response: NextResponse) {
  const url = request.nextUrl.clone()
  url.pathname = '/dashboard'
  url.search = ''
  url.searchParams.set('error', 'profile')
  return copyCookies(response, NextResponse.redirect(url))
}

function forbiddenResponse(request: NextRequest, response: NextResponse) {
  const url = request.nextUrl.clone()
  url.pathname = '/forbidden'
  url.search = ''
  // Next's forbidden UI renders with a real 403 status.
  return copyCookies(response, NextResponse.rewrite(url, { status: 403 }))
}

function clearPendingCookies(response: NextResponse) {
  for (const name of AUTH_PENDING_COOKIES) {
    response.cookies.set(name, '', { path: '/', maxAge: 0 })
  }
  return response
}

function authErrorRedirect(
  request: NextRequest,
  response: NextResponse,
  error: 'oauth' | 'auth-link',
) {
  const url = request.nextUrl.clone()
  url.pathname = '/login'
  url.search = ''
  url.searchParams.set('error', error)
  return clearPendingCookies(copyCookies(response, NextResponse.redirect(url)))
}

/**
 * Refreshes the Supabase session on matched requests, protects authenticated
 * routes and enforces role gates. Authorization always calls getUser() and
 * reads the role from `profiles` — never from user metadata.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })
  const { pathname } = request.nextUrl

  if (!hasSupabaseEnv) {
    if (isAuthRequiredPath(pathname)) return loginRedirect(request, response)
    return response
  }

  try {
    const supabase = createServerClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value)
          })
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options)
          })
        },
      },
    })

    // getUser() validates the token with Supabase and refreshes it when needed.
    // Never use getSession() for server-side authorization.
    const {
      data: { user },
    } = await supabase.auth.getUser()

    // Email and OAuth callbacks are configured to land on the Site URL root
    // because the staging project has no editable redirect allowlist. Hand
    // those codes to the proper route handler with all cookies intact.
    const query = request.nextUrl.searchParams
    if (
      pathname === '/' &&
      (query.has('code') || query.has('token_hash'))
    ) {
      const intent = request.cookies.get(AUTH_INTENT_COOKIE)?.value
      const target = request.nextUrl.clone()
      target.pathname = intent === 'oauth' ? '/auth/callback' : '/auth/confirm'
      return copyCookies(response, NextResponse.redirect(target))
    }

    // Supabase sends failed OAuth or email-link attempts back to the Site URL
    // with `error` / `error_code` query params. Surface a clean login error.
    if (pathname === '/' && (query.has('error') || query.has('error_code'))) {
      const intent = request.cookies.get(AUTH_INTENT_COOKIE)?.value
      return authErrorRedirect(request, response, intent === 'oauth' ? 'oauth' : 'auth-link')
    }

    if (isAuthRequiredPath(pathname)) {
      if (!user) return loginRedirect(request, response)

      if (
        isAdminOnlyPath(pathname) ||
        isOwnerOnlyPath(pathname) ||
        isStudentOnlyPath(pathname)
      ) {
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .maybeSingle<{ role: string }>()

        if (error || !profile?.role) {
          return profileErrorRedirect(request, response)
        }
        if (
          (isAdminOnlyPath(pathname) && profile.role !== 'admin') ||
          (isOwnerOnlyPath(pathname) && profile.role !== 'owner') ||
          (isStudentOnlyPath(pathname) && profile.role !== 'student')
        ) {
          return forbiddenResponse(request, response)
        }
      }
    }

    if (
      user &&
      isAuthEntryPath(pathname) &&
      request.nextUrl.searchParams.get('reason') !== 'session'
    ) {
      const next = safeNextPath(request.nextUrl.searchParams.get('next'), '/dashboard')
      const target = new URL(next, request.url)
      return copyCookies(response, NextResponse.redirect(target))
    }

    return response
  } catch (error) {
    // A network or configuration failure must not take down public pages.
    console.error('[middleware] Supabase session refresh failed:', error)
    if (isAuthRequiredPath(pathname)) return loginRedirect(request, response)
    return response
  }
}
