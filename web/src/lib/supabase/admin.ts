import 'server-only'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { serverEnv } from '@/lib/env/server'

let adminClient: SupabaseClient | null = null

/**
 * Service-role client. Bypasses Row Level Security, so it must only be used in
 * server code that has already checked the caller's identity and permissions.
 *
 * The "server-only" import at the top of this file makes a Client Component
 * import fail at build time.
 */
export function createAdminClient(): SupabaseClient {
  if (!serverEnv.supabaseUrl || !serverEnv.supabaseServiceRoleKey) {
    throw new Error(
      'Supabase admin is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server.',
    )
  }

  if (!adminClient) {
    adminClient = createClient(serverEnv.supabaseUrl, serverEnv.supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    })
  }

  return adminClient
}
