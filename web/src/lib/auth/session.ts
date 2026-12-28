import 'server-only'

import { cache } from 'react'
import { forbidden, redirect, unstable_rethrow } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import type { NotificationPreferences, Role, VerificationStatus } from '@roomi/shared'

import { hasSupabaseEnv } from '@/lib/env'
import { isOnboardingComplete } from '@/lib/auth/profile'
import { safeNextPath } from '@/lib/auth/redirect'
import { createClient } from '@/lib/supabase/server'

export { isOnboardingComplete }

export interface ProfileRecord {
  id: string
  full_name: string
  avatar_url: string | null
  phone: string | null
  role: Role
  college_id: string | null
  college_year: string | null
  branch: string | null
  business_name: string | null
  property_area: string | null
  property_count: number | null
  notification_preferences: NotificationPreferences
  id_verification_status: VerificationStatus
  verification_requested_at: string | null
  created_at: string
  updated_at: string
}

const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  matches: true,
  enquiries: true,
  updates: true,
}

function normalizePreferences(value: unknown): NotificationPreferences {
  if (!value || typeof value !== 'object') return DEFAULT_NOTIFICATION_PREFERENCES
  const record = value as Record<string, unknown>
  return {
    matches: record.matches !== false,
    enquiries: record.enquiries !== false,
    updates: record.updates !== false,
  }
}

export interface Viewer {
  id: string
  email: string
  fullName: string
  avatarUrl: string | null
  role: Role
  profile: ProfileRecord
}

interface AuthContext {
  supabase: Awaited<ReturnType<typeof createClient>>
  user: User
  profile: ProfileRecord
  viewer: Viewer
}

const loadAuthContext = cache(async (): Promise<AuthContext | null> => {
  if (!hasSupabaseEnv) return null

  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) return null

    const { data: rawProfile, error: profileError } = await supabase
      .from('profiles')
      .select(
        'id, full_name, avatar_url, phone, role, college_id, college_year, branch, business_name, property_area, property_count, notification_preferences, id_verification_status, verification_requested_at, created_at, updated_at',
      )
      .eq('id', user.id)
      .maybeSingle<Omit<ProfileRecord, 'notification_preferences'> & { notification_preferences: unknown }>()

    if (profileError || !rawProfile) return null

    const profile: ProfileRecord = {
      ...rawProfile,
      notification_preferences: normalizePreferences(rawProfile.notification_preferences),
      id_verification_status: rawProfile.id_verification_status ?? 'not_submitted',
    }

    const viewer: Viewer = {
      id: user.id,
      email: user.email ?? '',
      fullName: profile.full_name,
      avatarUrl: profile.avatar_url,
      role: profile.role,
      profile,
    }

    return { supabase, user, profile, viewer }
  } catch (error) {
    // Let Next.js control-flow errors (dynamic rendering, redirects) propagate
    // instead of treating them as a missing session during prerender.
    unstable_rethrow(error)
    console.error('[auth] Could not load session:', error)
    return null
  }
})

/** Non-redirecting viewer lookup for layout chrome and public pages. */
export async function getViewer(): Promise<Viewer | null> {
  const context = await loadAuthContext()
  return context?.viewer ?? null
}

function loginRedirect(nextPath: string): never {
  const next = safeNextPath(nextPath)
  // `reason=session` lets the login page explain what happened and stops the
  // middleware from bouncing a signed-in user with an unreadable profile back
  // to the protected page in a loop.
  redirect(`/login?next=${encodeURIComponent(next)}&reason=session`)
}

/**
 * The single authorization helper for protected pages and server actions.
 * Always validates the JWT with Supabase Auth via getUser() and reads the role
 * from the profiles table, never from user metadata.
 */
export async function requireUser(nextPath = '/dashboard'): Promise<AuthContext> {
  const context = await loadAuthContext()
  if (!context) loginRedirect(nextPath)
  return context
}

export async function requireRole(
  role: Role,
  nextPath = '/dashboard',
): Promise<AuthContext> {
  const context = await requireUser(nextPath)
  // Cross-role pages, server actions and route handlers return a real 403
  // instead of silently redirecting. Middleware enforces the same boundary
  // before the request reaches the app, and RLS backs it up at the database.
  if (context.profile.role !== role) forbidden()
  return context
}
