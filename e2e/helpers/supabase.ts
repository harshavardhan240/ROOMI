import { createClient } from '@supabase/supabase-js'

import { requireEnv } from './env'

type Client = ReturnType<typeof createClient>

let admin: Client | null = null

/** Service-role client for test fixtures only. Never import from app code. */
export function adminClient(): Client {
  if (!admin) {
    admin = createClient(
      requireEnv('NEXT_PUBLIC_SUPABASE_URL'),
      requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
      { auth: { persistSession: false, autoRefreshToken: false } },
    )
  }
  return admin
}

/** Anonymous client used to exercise the public REST API directly. */
export function anonClient(accessToken?: string): Client {
  return createClient(
    requireEnv('NEXT_PUBLIC_SUPABASE_URL'),
    requireEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : undefined,
    },
  )
}
