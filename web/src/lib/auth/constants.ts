export const AUTH_INTENT_COOKIE = 'roomi_auth_intent'
export const AUTH_NEXT_COOKIE = 'roomi_auth_next'
export const SIGNUP_ROLE_COOKIE = 'roomi_signup_role'
export const RECOVERY_COOKIE = 'roomi_password_recovery'
export const PASSWORD_RESET_EMAIL_COOKIE = 'roomi_password_reset_email'
/** Form field name Cloudflare Turnstile uses for the verification token. */
export const CAPTCHA_FIELD_NAME = 'cf-turnstile-response'

export type AuthIntent = 'signup' | 'recovery' | 'oauth'
export type SignupRoleRequest = 'student' | 'owner'

export const AUTH_COOKIE_MAX_AGE = 60 * 30
export const RECOVERY_COOKIE_MAX_AGE = 60 * 15
export const PASSWORD_RESET_EMAIL_MAX_AGE = 60 * 60

export const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: AUTH_COOKIE_MAX_AGE,
}

export const RECOVERY_COOKIE_OPTIONS = {
  ...AUTH_COOKIE_OPTIONS,
  maxAge: RECOVERY_COOKIE_MAX_AGE,
}

export const PASSWORD_RESET_EMAIL_COOKIE_OPTIONS = {
  ...AUTH_COOKIE_OPTIONS,
  maxAge: PASSWORD_RESET_EMAIL_MAX_AGE,
}

export const AUTH_PENDING_COOKIES = [
  AUTH_INTENT_COOKIE,
  AUTH_NEXT_COOKIE,
  SIGNUP_ROLE_COOKIE,
] as const
