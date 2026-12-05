'use client'

import { createBrowserClient } from '@supabase/ssr'

import { hasSupabaseEnv, publicEnv } from '@/lib/env'

/**
 * Browser Supabase client. Uses cookies through @supabase/ssr so the session
 * written here is readable by the server on the next request.
 */
export function createClient() {
  if (!hasSupabaseEnv) {
    throw new Error(
      'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to web/.env.local.',
    )
  }

  return createBrowserClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey)
}
