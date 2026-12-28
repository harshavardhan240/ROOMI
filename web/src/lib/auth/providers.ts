import 'server-only'

import { publicEnv } from '@/lib/env'

type OAuthProvider = 'google'

/**
 * Reads the project's public auth settings to see whether an OAuth provider is
 * enabled. Returns null when the settings cannot be read so callers can still
 * start the flow and let Supabase surface its own error.
 */
export async function isOAuthProviderEnabled(
  provider: OAuthProvider,
): Promise<boolean | null> {
  try {
    const response = await fetch(`${publicEnv.supabaseUrl.replace(/\/$/, '')}/auth/v1/settings`, {
      headers: { apikey: publicEnv.supabaseAnonKey },
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    })
    if (!response.ok) return null

    const settings = (await response.json()) as { external?: Record<string, boolean> }
    return settings.external?.[provider] === true
  } catch (error) {
    console.error('[auth] Could not read auth provider settings:', error)
    return null
  }
}
