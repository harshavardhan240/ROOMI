import 'server-only'

import { z } from 'zod'
import { publicEnv } from '@/lib/env'

/**
 * Server-only environment values. This file imports "server-only", so any
 * attempt to reach it from a Client Component fails the build.
 */
const serverEnvSchema = z.object({
  supabaseServiceRoleKey: z.string(),
  razorpayKeyId: z.string(),
  razorpayKeySecret: z.string(),
  razorpayWebhookSecret: z.string(),
  resendApiKey: z.string(),
  emailFrom: z.string(),
  upstashRedisRestUrl: z.string(),
  upstashRedisRestToken: z.string(),
  sentryAuthToken: z.string(),
  cronSecret: z.string(),
  turnstileSecretKey: z.string(),
})

const rawServerEnv = {
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID?.trim() ?? '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET?.trim() ?? '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? '',
  resendApiKey: process.env.RESEND_API_KEY?.trim() ?? '',
  emailFrom: process.env.EMAIL_FROM?.trim() || 'Roomi <hello@roomi.app>',
  upstashRedisRestUrl: process.env.UPSTASH_REDIS_REST_URL?.trim() ?? '',
  upstashRedisRestToken: process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ?? '',
  sentryAuthToken: process.env.SENTRY_AUTH_TOKEN?.trim() ?? '',
  cronSecret: process.env.CRON_SECRET?.trim() ?? '',
  turnstileSecretKey: process.env.TURNSTILE_SECRET_KEY?.trim() ?? '',
}

const parsedServerEnv = serverEnvSchema.safeParse(rawServerEnv)

if (!parsedServerEnv.success && process.env.NODE_ENV !== 'production') {
  console.warn('[env] Invalid server environment variables:', parsedServerEnv.error.issues)
}

export const serverEnv = {
  ...(parsedServerEnv.success ? parsedServerEnv.data : rawServerEnv),
  supabaseUrl: publicEnv.supabaseUrl,
}

export const hasSupabaseAdminEnv = Boolean(
  serverEnv.supabaseUrl && serverEnv.supabaseServiceRoleKey,
)
