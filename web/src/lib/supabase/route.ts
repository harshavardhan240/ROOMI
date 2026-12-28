import 'server-only'

import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

import { hasSupabaseEnv, publicEnv } from '@/lib/env'

/**
 * Supabase client for Route Handlers where we need to copy auth cookies onto a
 * custom redirect response. Never use getSession() for authorization.
 */
export function createRouteClient(request: NextRequest) {
  if (!hasSupabaseEnv) {
    throw new Error('Supabase is not configured.')
  }

  let response = NextResponse.next({ request })

  const supabase = createServerClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options)
        })
      },
    },
  })

  return {
    supabase,
    applyCookies(target: NextResponse) {
      for (const cookie of response.cookies.getAll()) {
        target.cookies.set(cookie)
      }
      return target
    },
  }
}
