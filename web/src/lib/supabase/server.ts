import 'server-only'

import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'

import { hasSupabaseEnv, publicEnv } from '@/lib/env'

/**
 * Cookie-aware Supabase client for Server Components, Server Actions and Route
 * Handlers. Always use `supabase.auth.getUser()` on the server before making
 * authorization decisions.
 */
export async function createClient() {
  if (!hasSupabaseEnv) {
    throw new Error(
      'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to web/.env.local.',
    )
  }

  const cookieStore = await cookies()

  return createServerClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options)
          })
        } catch {
          // Server Components cannot write cookies. The middleware refreshes
          // the session and writes updated cookies on the response instead.
        }
      },
    },
  })
}
