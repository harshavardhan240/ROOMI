import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

import { hasSupabaseEnv, publicEnv } from '@/lib/env'

/**
 * Refreshes the Supabase session on every matched request and writes the
 * updated auth cookies to both the request and the response.
 *
 * Route protection and role checks are added in Part 4; this function's only
 * job right now is to keep sessions fresh.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })

  if (!hasSupabaseEnv) return response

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
    await supabase.auth.getUser()
  } catch (error) {
    // A network or configuration failure must not take down public pages.
    console.error('[middleware] Supabase session refresh failed:', error)
  }

  return response
}
