'use client'

import { useActionState, useState } from 'react'
import { GraduationCap, Home } from 'lucide-react'

import { signupAction } from '@/actions/auth'
import { GoogleAuthButton } from '@/components/auth/google-auth-button'
import { TurnstileField } from '@/components/auth/turnstile-field'
import { FieldError, FormField } from '@/components/ui/form-field'
import { FormMessage } from '@/components/ui/form-message'
import { PasswordField } from '@/components/ui/password-field'
import { initialAuthFormState } from '@/lib/auth/types'
import { cn } from '@/lib/cn'

const ROLE_OPTIONS = [
  {
    value: 'student' as const,
    title: 'I’m a student',
    description: 'Looking for a room near campus',
    icon: GraduationCap,
  },
  {
    value: 'owner' as const,
    title: 'I’m a PG owner',
    description: 'Renting rooms to students',
    icon: Home,
  },
]

export function SignupForm({ initialRole = 'student' }: { initialRole?: 'student' | 'owner' }) {
  const [state, formAction, pending] = useActionState(signupAction, initialAuthFormState)
  const [role, setRole] = useState<'student' | 'owner'>(initialRole)

  return (
    <div className="space-y-5">
      <form action={formAction} className="space-y-4">
        {state.status === 'error' && state.message ? (
          <FormMessage>{state.message}</FormMessage>
        ) : null}

        <FormField
          id="signup-name"
          name="fullName"
          type="text"
          label="Full name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={80}
          placeholder="Your name"
          defaultValue={state.values?.fullName ?? ''}
          error={state.fieldErrors?.fullName}
        />

        <FormField
          id="signup-email"
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          inputMode="email"
          required
          placeholder="you@example.com"
          defaultValue={state.values?.email ?? ''}
          error={state.fieldErrors?.email}
        />

        <PasswordField
          id="signup-password"
          name="password"
          label="Password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          placeholder="At least 8 characters with a number"
          hint="Use 8 or more characters, including a letter and a number."
          error={state.fieldErrors?.password}
        />

        <fieldset aria-describedby={state.fieldErrors?.roleRequest ? 'signup-role-error' : undefined}>
          <legend className="text-xs font-medium tracking-[0.01em] text-foreground/90">
            I am joining as
          </legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {ROLE_OPTIONS.map((option) => {
              const Icon = option.icon
              const active = role === option.value
              return (
                <label
                  key={option.value}
                  className={cn(
                    'relative flex min-h-20 cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring',
                    active
                      ? 'border-accent bg-accent/10'
                      : 'border-foreground/15 bg-background/40 hover:border-foreground/30',
                  )}
                >
                  <input
                    type="radio"
                    name="roleRequest"
                    value={option.value}
                    checked={active}
                    onChange={() => setRole(option.value)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden
                    className={cn(
                      'mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border',
                      active
                        ? 'border-accent bg-accent text-accent-foreground'
                        : 'border-foreground/15 text-muted',
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-base font-medium leading-tight">
                      {option.title}
                    </span>
                    <span className="mt-0.5 block text-xs leading-5 text-muted">
                      {option.description}
                    </span>
                  </span>
                </label>
              )
            })}
          </div>
          <p className="mt-2 px-1 text-[11px] leading-5 text-muted">
            Your choice is a request — only students and PG owners can sign up here. Admin access is
            never self-assigned.
          </p>
          <FieldError id="signup-role-error" message={state.fieldErrors?.roleRequest} />
        </fieldset>

        <div>
          <div className="flex items-start gap-3 px-1">
            <input
              id="signup-terms"
              name="acceptTerms"
              type="checkbox"
              required
              aria-invalid={state.fieldErrors?.acceptTerms ? true : undefined}
              aria-describedby={state.fieldErrors?.acceptTerms ? 'signup-terms-error' : undefined}
              className="mt-0.5 size-4 shrink-0 rounded border-foreground/25 bg-background accent-[#e87557]"
            />
            <label htmlFor="signup-terms" className="text-xs leading-5 text-muted">
              I agree to Roomi’s terms of use and privacy policy.
            </label>
          </div>
          <FieldError id="signup-terms-error" message={state.fieldErrors?.acceptTerms} />
        </div>

        <TurnstileField resetOn={state} />

        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground shadow-[0_18px_44px_-22px_rgba(232,117,87,0.85)] transition-colors hover:bg-dawn disabled:cursor-not-allowed disabled:opacity-65"
        >
          {pending ? 'Creating your account…' : 'Create account'}
        </button>
      </form>

      <div className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
        <span aria-hidden className="h-px flex-1 bg-foreground/10" />
        or
        <span aria-hidden className="h-px flex-1 bg-foreground/10" />
      </div>

      <GoogleAuthButton label="Sign up with Google" roleRequest={role} />
    </div>
  )
}
