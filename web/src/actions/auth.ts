'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import {
  changePasswordSchema,
  deleteAccountSchema,
  emailSchema,
  forgotPasswordSchema,
  loginSchema,
  onboardingOwnerSchema,
  onboardingStudentSchema,
  resetPasswordSchema,
  signupSchema,
  verifyResetCodeSchema,
} from '@roomi/shared'

import {
  AUTH_COOKIE_OPTIONS,
  AUTH_INTENT_COOKIE,
  AUTH_NEXT_COOKIE,
  PASSWORD_RESET_EMAIL_COOKIE,
  PASSWORD_RESET_EMAIL_COOKIE_OPTIONS,
  RECOVERY_COOKIE,
  RECOVERY_COOKIE_OPTIONS,
  SIGNUP_ROLE_COOKIE,
  type AuthIntent,
  type SignupRoleRequest,
} from '@/lib/auth/constants'
import { limitAuthRequest, rateLimitMessage } from '@/lib/auth/rate-limit'
import { isOAuthProviderEnabled } from '@/lib/auth/providers'
import { resolvePostAuthDestination } from '@/lib/auth/profile'
import { safeNextPath } from '@/lib/auth/redirect'
import { requireUser } from '@/lib/auth/session'
import type { AuthFormState } from '@/lib/auth/types'
import { verifyCaptcha } from '@/lib/captcha'
import { publicEnv } from '@/lib/env'
import { hasSupabaseAdminEnv } from '@/lib/env/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path[0]
    if (typeof key === 'string' && !(key in result)) result[key] = issue.message
  }
  return result
}

function validationError(error: z.ZodError, values?: Record<string, string>): AuthFormState {
  return {
    status: 'error',
    message: 'Please fix the highlighted fields.',
    fieldErrors: fieldErrorsFrom(error),
    values,
  }
}

function siteUrl() {
  return publicEnv.siteUrl.replace(/\/$/, '')
}

export async function signupAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const raw = {
    fullName: String(formData.get('fullName') ?? ''),
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
    roleRequest: String(formData.get('roleRequest') ?? ''),
    acceptTerms: formData.get('acceptTerms') === 'on',
  }
  const parsed = signupSchema.safeParse(raw)
  if (!parsed.success) {
    return validationError(parsed.error, {
      fullName: raw.fullName,
      email: raw.email,
      roleRequest: raw.roleRequest,
    })
  }

  const captcha = await verifyCaptcha(formData)
  if (!captcha.ok) {
    return {
      status: 'error',
      message: captcha.message,
      values: { fullName: raw.fullName, email: raw.email, roleRequest: raw.roleRequest },
    }
  }

  const limit = await limitAuthRequest('signup')
  if (!limit.success) return { status: 'error', message: rateLimitMessage(limit) }

  const supabase = await createClient()
  const { fullName, email, password, roleRequest } = parsed.data
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: siteUrl(),
    },
  })

  if (error) {
    const code = 'code' in error ? error.code : undefined
    if (code === 'user_already_exists' || code === 'email_exists') {
      return {
        status: 'error',
        fieldErrors: { email: 'An account with this email already exists. Try signing in.' },
        values: { fullName, email, roleRequest },
      }
    }
    if (code === 'over_email_send_rate_limit' || error.status === 429) {
      return {
        status: 'error',
        message: 'Too many emails have been sent right now. Wait a little and try again.',
        values: { fullName, email, roleRequest },
      }
    }
    if (code === 'weak_password') {
      return {
        status: 'error',
        fieldErrors: { password: error.message || 'Choose a stronger password.' },
        values: { fullName, email, roleRequest },
      }
    }
    console.error('[auth] signup failed:', code ?? error.status)
    return {
      status: 'error',
      message: 'We could not create your account right now. Please try again.',
      values: { fullName, email, roleRequest },
    }
  }

  if (data.user) {
    const isExistingObfuscatedUser =
      Array.isArray(data.user.identities) && data.user.identities.length === 0

    if (!isExistingObfuscatedUser && hasSupabaseAdminEnv) {
      // The signup choice is only a request. A service-role-only database
      // function applies student/owner and rejects admin outright.
      try {
        const { error: roleError } = await createAdminClient().rpc('apply_signup_role_request', {
          p_user_id: data.user.id,
          p_requested_role: roleRequest,
        })
        if (roleError) {
          console.error('[auth] Could not apply signup role request:', roleError.code)
        }
      } catch (roleError) {
        console.error('[auth] Could not apply signup role request:', roleError)
      }
    }
  }

  const cookieStore = await cookies()
  cookieStore.set(AUTH_INTENT_COOKIE, 'signup', AUTH_COOKIE_OPTIONS)
  cookieStore.set(AUTH_NEXT_COOKIE, '/onboarding', AUTH_COOKIE_OPTIONS)

  if (data.session) {
    revalidatePath('/', 'layout')
    redirect('/onboarding')
  }

  redirect(`/verify-email?email=${encodeURIComponent(email)}`)
}

export async function loginAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const raw = {
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  }
  const next = safeNextPath(formData.get('next'), '/dashboard')
  const parsed = loginSchema.safeParse(raw)
  if (!parsed.success) return validationError(parsed.error, { email: raw.email })

  const limit = await limitAuthRequest('login')
  if (!limit.success) {
    return { status: 'error', message: rateLimitMessage(limit), values: { email: raw.email } }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data)

  if (error || !data.user) {
    const code = error && 'code' in error ? error.code : undefined
    if (code === 'email_not_confirmed') {
      return {
        status: 'error',
        message: 'Verify your email before signing in.',
        verifyEmail: parsed.data.email,
        values: { email: parsed.data.email },
      }
    }
    return {
      status: 'error',
      message: 'Email or password is incorrect.',
      values: { email: parsed.data.email },
    }
  }

  let target = next
  if (next === '/dashboard') {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select(
        'role, full_name, phone, college_id, college_year, branch, business_name, property_area, property_count',
      )
      .eq('id', data.user.id)
      .maybeSingle<{
        role: 'student' | 'owner' | 'admin'
        full_name: string
        phone: string | null
        college_id: string | null
        college_year: string | null
        branch: string | null
        business_name: string | null
        property_area: string | null
        property_count: number | null
      }>()

    if (profileError) {
      console.error('[auth] Login profile lookup failed:', profileError.code)
    } else {
      target = resolvePostAuthDestination(next, profile)
    }
  }

  const cookieStore = await cookies()
  cookieStore.delete(AUTH_NEXT_COOKIE)
  cookieStore.delete(AUTH_INTENT_COOKIE)
  cookieStore.delete(SIGNUP_ROLE_COOKIE)
  cookieStore.delete(RECOVERY_COOKIE)
  cookieStore.delete(PASSWORD_RESET_EMAIL_COOKIE)
  revalidatePath('/', 'layout')
  redirect(target)
}

export async function forgotPasswordAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const raw = { email: String(formData.get('email') ?? '') }
  const parsed = forgotPasswordSchema.safeParse(raw)
  if (!parsed.success) return validationError(parsed.error, { email: raw.email })

  const captcha = await verifyCaptcha(formData)
  if (!captcha.ok) {
    return { status: 'error', message: captcha.message, values: { email: raw.email } }
  }

  const limit = await limitAuthRequest('passwordReset')
  if (!limit.success) {
    return { status: 'error', message: rateLimitMessage(limit), values: { email: raw.email } }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: siteUrl(),
  })
  if (error && error.status === 429) {
    return {
      status: 'error',
      message: 'Too many emails have been sent right now. Wait a little and try again.',
      values: { email: raw.email },
    }
  }
  if (error) console.error('[auth] password reset email failed:', error.status)

  const cookieStore = await cookies()
  cookieStore.set(
    PASSWORD_RESET_EMAIL_COOKIE,
    parsed.data.email,
    PASSWORD_RESET_EMAIL_COOKIE_OPTIONS,
  )
  cookieStore.set(AUTH_INTENT_COOKIE, 'recovery', AUTH_COOKIE_OPTIONS)
  cookieStore.set(AUTH_NEXT_COOKIE, '/reset-password', AUTH_COOKIE_OPTIONS)

  redirect('/forgot-password/verify')
}

export async function verifyResetCodeAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const raw = { code: String(formData.get('code') ?? '') }
  const parsed = verifyResetCodeSchema.safeParse(raw)
  if (!parsed.success) return validationError(parsed.error, { code: raw.code })

  const cookieStore = await cookies()
  const email = emailSchema.safeParse(cookieStore.get(PASSWORD_RESET_EMAIL_COOKIE)?.value ?? '')
  if (!email.success) {
    return {
      status: 'error',
      message: 'Your reset request expired. Enter your email again to get a new code.',
    }
  }

  const limit = await limitAuthRequest('verifyResetCode')
  if (!limit.success) return { status: 'error', message: rateLimitMessage(limit) }

  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({
    email: email.data,
    token: parsed.data.code,
    type: 'recovery',
  })

  if (error) {
    if (error.status === 429) {
      return {
        status: 'error',
        message: 'Too many code attempts right now. Wait a little and try again.',
      }
    }
    console.error('[auth] reset code verification failed:', error.code ?? error.status)
    return {
      status: 'error',
      fieldErrors: {
        code: 'That code is not right or has expired. Check your email and try again.',
      },
    }
  }

  cookieStore.set(RECOVERY_COOKIE, '1', RECOVERY_COOKIE_OPTIONS)
  cookieStore.set(AUTH_INTENT_COOKIE, 'recovery', AUTH_COOKIE_OPTIONS)
  cookieStore.set(AUTH_NEXT_COOKIE, '/reset-password', AUTH_COOKIE_OPTIONS)
  cookieStore.delete(PASSWORD_RESET_EMAIL_COOKIE)
  revalidatePath('/', 'layout')
  redirect('/reset-password')
}

export async function resetPasswordAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const raw = {
    password: String(formData.get('password') ?? ''),
    confirmPassword: String(formData.get('confirmPassword') ?? ''),
  }
  const parsed = resetPasswordSchema.safeParse(raw)
  if (!parsed.success) return validationError(parsed.error)

  const cookieStore = await cookies()
  if (cookieStore.get(RECOVERY_COOKIE)?.value !== '1') {
    return {
      status: 'error',
      message: 'Your reset session expired. Request a new code to change your password.',
    }
  }

  const limit = await limitAuthRequest('changePassword')
  if (!limit.success) return { status: 'error', message: rateLimitMessage(limit) }

  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError || !user) {
    return {
      status: 'error',
      message: 'Your reset session expired. Request a new code to change your password.',
    }
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error) {
    if (error.status === 429) {
      return {
        status: 'error',
        message: 'Too many password updates right now. Wait a little and try again.',
      }
    }
    if (error.code === 'same_password') {
      return {
        status: 'error',
        fieldErrors: { password: 'Choose a password you have not used here before.' },
      }
    }
    return {
      status: 'error',
      message: 'We could not update your password. Request a fresh code and try again.',
    }
  }

  await supabase.auth.signOut({ scope: 'others' }).catch(() => undefined)
  await clearLocalSession()
  revalidatePath('/', 'layout')
  redirect('/login?notice=password-updated')
}

export async function changePasswordAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const { supabase, user } = await requireUser()
  const raw = {
    currentPassword: String(formData.get('currentPassword') ?? ''),
    password: String(formData.get('password') ?? ''),
    confirmPassword: String(formData.get('confirmPassword') ?? ''),
  }
  const parsed = changePasswordSchema.safeParse(raw)
  if (!parsed.success) return validationError(parsed.error)

  const limit = await limitAuthRequest('changePassword')
  if (!limit.success) return { status: 'error', message: rateLimitMessage(limit) }

  const hasEmailIdentity =
    user.identities?.some((identity) => identity.provider === 'email') ?? false
  const email = user.email ?? ''

  if (hasEmailIdentity) {
    if (!raw.currentPassword) {
      return {
        status: 'error',
        message: 'Please fix the highlighted fields.',
        fieldErrors: { currentPassword: 'Enter your current password.' },
      }
    }
    if (!email) {
      return {
        status: 'error',
        message: 'We could not update your password. Please try again.',
      }
    }

    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email,
      password: raw.currentPassword,
    })
    if (verifyError) {
      if (verifyError.status === 429) {
        return {
          status: 'error',
          message: 'Too many attempts right now. Wait a little and try again.',
        }
      }
      return {
        status: 'error',
        message: 'Please fix the highlighted fields.',
        fieldErrors: { currentPassword: 'Your current password is not right.' },
      }
    }
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error) {
    if (error.status === 429) {
      return {
        status: 'error',
        message: 'Too many password updates right now. Wait a little and try again.',
      }
    }
    if (error.code === 'same_password') {
      return {
        status: 'error',
        message: 'Please fix the highlighted fields.',
        fieldErrors: { password: 'Choose a password you have not used here before.' },
      }
    }
    console.error('[auth] profile password update failed:', error.code ?? error.status)
    return {
      status: 'error',
      message: 'We could not update your password. Please try again.',
    }
  }

  await supabase.auth.signOut({ scope: 'others' }).catch(() => undefined)
  return {
    status: 'success',
    message: 'Password updated. Other sessions have been signed out.',
  }
}

export async function resendVerificationAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const raw = { email: String(formData.get('email') ?? '') }
  const parsed = emailSchema.safeParse(raw.email)
  if (!parsed.success) {
    return {
      status: 'error',
      fieldErrors: {
        email: parsed.error.issues[0]?.message ?? 'Enter a valid email address.',
      },
      values: { email: raw.email },
    }
  }

  const captcha = await verifyCaptcha(formData)
  if (!captcha.ok) {
    return { status: 'error', message: captcha.message, values: { email: raw.email } }
  }

  const limit = await limitAuthRequest('resendEmail')
  if (!limit.success) {
    return { status: 'error', message: rateLimitMessage(limit), values: { email: raw.email } }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: parsed.data,
    options: { emailRedirectTo: siteUrl() },
  })
  if (error && error.status === 429) {
    return {
      status: 'error',
      message: 'Too many emails have been sent right now. Wait a little and try again.',
      values: { email: parsed.data },
    }
  }

  const cookieStore = await cookies()
  cookieStore.set(AUTH_INTENT_COOKIE, 'signup', AUTH_COOKIE_OPTIONS)
  cookieStore.set(AUTH_NEXT_COOKIE, '/onboarding', AUTH_COOKIE_OPTIONS)

  return {
    status: 'success',
    message: `If ${parsed.data} is waiting for verification, a new link is on its way.`,
    values: { email: parsed.data },
  }
}

const googleStartSchema = z.object({
  roleRequest: z.enum(['student', 'owner']).optional(),
  next: z.string().optional(),
})

export async function googleAuthAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const roleValue = String(formData.get('roleRequest') ?? '')
  const parsed = googleStartSchema.safeParse({
    roleRequest: roleValue === 'student' || roleValue === 'owner' ? roleValue : undefined,
    next: formData.get('next') ? String(formData.get('next')) : undefined,
  })
  const roleRequest: SignupRoleRequest | undefined = parsed.success
    ? parsed.data.roleRequest
    : undefined
  const next = safeNextPath(
    parsed.success ? parsed.data.next : undefined,
    roleRequest ? '/onboarding' : '/dashboard',
  )

  const limit = await limitAuthRequest('oauth')
  if (!limit.success) return { status: 'error', message: rateLimitMessage(limit) }

  // GoTrue renders raw JSON when the provider is disabled, so check the public
  // auth settings first and keep the user inside the app with a clear message.
  if ((await isOAuthProviderEnabled('google')) === false) {
    return {
      status: 'error',
      message: 'Google sign-in is not available right now. Use email and password instead.',
    }
  }

  const cookieStore = await cookies()
  const intent: AuthIntent = 'oauth'
  cookieStore.set(AUTH_INTENT_COOKIE, intent, AUTH_COOKIE_OPTIONS)
  cookieStore.set(AUTH_NEXT_COOKIE, next, AUTH_COOKIE_OPTIONS)
  if (roleRequest) {
    cookieStore.set(SIGNUP_ROLE_COOKIE, roleRequest, AUTH_COOKIE_OPTIONS)
  } else {
    cookieStore.delete(SIGNUP_ROLE_COOKIE)
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: siteUrl() },
  })

  if (error || !data.url) {
    cookieStore.delete(AUTH_INTENT_COOKIE)
    cookieStore.delete(AUTH_NEXT_COOKIE)
    cookieStore.delete(SIGNUP_ROLE_COOKIE)
    return {
      status: 'error',
      message: 'Google sign-in is not available right now. Use email and password instead.',
    }
  }

  redirect(data.url)
}

export async function completeOnboardingAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const { supabase, user, profile } = await requireUser('/onboarding')
  const editing = formData.get('editing') === 'true'

  if (profile.role === 'admin') redirect('/admin')

  if (profile.role === 'owner') {
    const raw = {
      fullName: String(formData.get('fullName') ?? ''),
      phone: String(formData.get('phone') ?? ''),
      businessName: String(formData.get('businessName') ?? ''),
      propertyArea: String(formData.get('propertyArea') ?? ''),
      propertyCount: String(formData.get('propertyCount') ?? ''),
    }
    const parsed = onboardingOwnerSchema.safeParse(raw)
    if (!parsed.success) {
      return validationError(parsed.error, {
        fullName: raw.fullName,
        phone: raw.phone,
        businessName: raw.businessName,
        propertyArea: raw.propertyArea,
        propertyCount: raw.propertyCount,
      })
    }

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        business_name: parsed.data.businessName,
        property_area: parsed.data.propertyArea,
        property_count: parsed.data.propertyCount,
      })
      .eq('id', user.id)

    if (error) {
      console.error('[auth] owner onboarding update failed:', error.code)
      return { status: 'error', message: 'We could not save your details. Please try again.' }
    }

    revalidatePath('/', 'layout')
    redirect(editing ? '/owner/profile?updated=1' : '/owner?onboarded=1')
  }

  const raw = {
    fullName: String(formData.get('fullName') ?? ''),
    phone: String(formData.get('phone') ?? ''),
    collegeId: String(formData.get('collegeId') ?? ''),
    collegeYear: String(formData.get('collegeYear') ?? ''),
    branch: String(formData.get('branch') ?? ''),
  }
  const parsed = onboardingStudentSchema.safeParse(raw)
  if (!parsed.success) {
    return validationError(parsed.error, {
      fullName: raw.fullName,
      phone: raw.phone,
      collegeId: raw.collegeId,
      collegeYear: raw.collegeYear,
      branch: raw.branch,
    })
  }

  const { data: college, error: collegeError } = await supabase
    .from('colleges')
    .select('id')
    .eq('id', parsed.data.collegeId)
    .eq('is_active', true)
    .maybeSingle()

  if (collegeError || !college) {
    return {
      status: 'error',
      fieldErrors: { collegeId: 'Choose an active college from the list.' },
      values: { ...raw },
    }
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
      college_id: parsed.data.collegeId,
      college_year: parsed.data.collegeYear,
      branch: parsed.data.branch,
    })
    .eq('id', user.id)

  if (error) {
    console.error('[auth] student onboarding update failed:', error.code)
    return { status: 'error', message: 'We could not save your details. Please try again.' }
  }

  revalidatePath('/', 'layout')
  redirect(editing ? '/student/profile?updated=1' : '/student?onboarded=1')
}

export async function deleteAccountAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const raw = { confirmation: String(formData.get('confirmation') ?? '').trim() }
  const parsed = deleteAccountSchema.safeParse(raw)
  if (!parsed.success) return validationError(parsed.error)

  const { user } = await requireUser('/dashboard')
  const limit = await limitAuthRequest('deleteAccount')
  if (!limit.success) return { status: 'error', message: rateLimitMessage(limit) }

  if (!hasSupabaseAdminEnv) {
    return {
      status: 'error',
      message: 'Account deletion is not configured on this server yet. Please contact support.',
    }
  }

  const admin = createAdminClient()
  await removeOwnedStorage(admin, user.id)
  const { error } = await admin.auth.admin.deleteUser(user.id)
  if (error) {
    console.error('[auth] account deletion failed:', error.status)
    return {
      status: 'error',
      message: 'We could not delete your account right now. Please try again or contact support.',
    }
  }

  await clearLocalSession()
  revalidatePath('/', 'layout')
  redirect('/?account=deleted')
}

const STORAGE_PAGE_SIZE = 100
const STORAGE_MAX_DEPTH = 4

async function collectStoragePaths(
  admin: ReturnType<typeof createAdminClient>,
  bucket: 'listing-photos' | 'avatars',
  prefix: string,
  depth = 0,
): Promise<string[]> {
  if (depth > STORAGE_MAX_DEPTH) return []
  const paths: string[] = []
  for (let offset = 0; ; offset += STORAGE_PAGE_SIZE) {
    const { data, error } = await admin.storage
      .from(bucket)
      .list(prefix, { limit: STORAGE_PAGE_SIZE, offset })
    if (error) throw error
    const entries = data ?? []
    for (const entry of entries) {
      const path = `${prefix}/${entry.name}`
      if (entry.id) {
        paths.push(path)
      } else {
        // Folders come back with a null id; walk into them so nested listing
        // photo paths are removed too.
        paths.push(...(await collectStoragePaths(admin, bucket, path, depth + 1)))
      }
    }
    if (entries.length < STORAGE_PAGE_SIZE) break
  }
  return paths
}

async function removeOwnedStorage(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
) {
  // Storage objects have no foreign key to auth.users, so clean up each
  // user-owned folder before deleting the auth user. Best-effort: a storage
  // hiccup should not block a user's right to delete their account.
  for (const bucket of ['listing-photos', 'avatars'] as const) {
    try {
      const paths = await collectStoragePaths(admin, bucket, userId)
      for (let index = 0; index < paths.length; index += STORAGE_PAGE_SIZE) {
        const chunk = paths.slice(index, index + STORAGE_PAGE_SIZE)
        const { error: removeError } = await admin.storage.from(bucket).remove(chunk)
        if (removeError) {
          console.error(`[auth] storage cleanup failed for ${bucket}:`, removeError.message)
        }
      }
    } catch (cleanupError) {
      console.error(`[auth] storage cleanup threw for ${bucket}:`, cleanupError)
    }
  }
}

export async function signOutAction() {
  await clearLocalSession()
  revalidatePath('/', 'layout')
  redirect('/')
}

async function clearLocalSession() {
  try {
    const supabase = await createClient()
    await supabase.auth.signOut({ scope: 'local' })
  } catch (error) {
    console.error('[auth] local sign out failed:', error)
  }

  const cookieStore = await cookies()
  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.startsWith('sb-') || cookie.name.startsWith('roomi_')) {
      cookieStore.delete(cookie.name)
    }
  }
}
