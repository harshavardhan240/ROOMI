import { z } from 'zod'

/**
 * Public environment values. Only variables prefixed with NEXT_PUBLIC_ may be
 * referenced here, because this module is bundled into the browser.
 *
 * The app is allowed to boot without Supabase or third-party keys so the
 * skeleton stays runnable during setup. Features that need a service call
 * check the corresponding capability flag before rendering.
 */
const publicEnvSchema = z.object({
  siteUrl: z.string().url(),
  supabaseUrl: z.union([z.string().url(), z.literal('')]),
  supabaseAnonKey: z.string(),
  googleMapsApiKey: z.string(),
  sentryDsn: z.union([z.string().url(), z.literal('')]),
  analyticsEnabled: z.boolean(),
  turnstileSiteKey: z.string(),
})

const rawPublicEnv = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'http://localhost:3000',
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '',
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '',
  googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? '',
  sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() ?? '',
  analyticsEnabled: process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === 'true',
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? '',
}

const parsedPublicEnv = publicEnvSchema.safeParse(rawPublicEnv)

if (!parsedPublicEnv.success && process.env.NODE_ENV !== 'production') {
  console.warn('[env] Invalid public environment variables:', parsedPublicEnv.error.issues)
}

export const publicEnv = parsedPublicEnv.success
  ? parsedPublicEnv.data
  : {
      ...rawPublicEnv,
      siteUrl: 'http://localhost:3000',
      supabaseUrl: '',
      supabaseAnonKey: '',
      sentryDsn: '',
    }

export const hasSupabaseEnv = Boolean(publicEnv.supabaseUrl && publicEnv.supabaseAnonKey)

/** True when the public key for the lazy-loaded map exists. */
export const hasMapsEnv = Boolean(publicEnv.googleMapsApiKey)

/** True when the public Turnstile site key exists; CAPTCHA widgets render only then. */
export const hasTurnstileEnv = Boolean(publicEnv.turnstileSiteKey)
