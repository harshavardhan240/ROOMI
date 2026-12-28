'use client'

import { createBrowserClient } from '@supabase/ssr'

import { publicEnv } from '@/lib/env'

type BrowserSupabase = ReturnType<typeof createBrowserClient>

let browserClient: BrowserSupabase | null = null

/**
 * Browser Supabase client for storage uploads only. It carries the signed-in
 * user's session and is never trusted for authorization; server actions
 * re-validate every path and RLS still applies to storage objects.
 */
export function getBrowserSupabase(): BrowserSupabase | null {
  if (!publicEnv.supabaseUrl || !publicEnv.supabaseAnonKey) return null
  if (!browserClient) {
    browserClient = createBrowserClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey)
  }
  return browserClient
}
