'use client'

import { useActionState } from 'react'

import { googleAuthAction } from '@/actions/auth'
import { FormMessage } from '@/components/ui/form-message'
import { initialAuthFormState } from '@/lib/auth/types'

export function GoogleAuthButton({
  label = 'Continue with Google',
  roleRequest,
  next,
}: {
  label?: string
  roleRequest?: 'student' | 'owner'
  next?: string
}) {
  const [state, formAction, pending] = useActionState(googleAuthAction, initialAuthFormState)

  return (
    <div>
      <form action={formAction}>
        {roleRequest ? <input type="hidden" name="roleRequest" value={roleRequest} /> : null}
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full border border-foreground/25 bg-transparent px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong disabled:cursor-not-allowed disabled:opacity-60"
        >
          <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden focusable="false">
            <path
              fill="#4285F4"
              d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.81Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3.01c-1.07.72-2.44 1.15-4.08 1.15-3.13 0-5.79-2.11-6.74-4.96H1.28v3.09A12 12 0 0 0 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.26 14.27A7.2 7.2 0 0 1 4.88 12c0-.79.14-1.55.38-2.27V6.64H1.28A12 12 0 0 0 0 12c0 1.93.46 3.76 1.28 5.36l3.98-3.09Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.28 6.64l3.98 3.09C6.21 6.88 8.87 4.77 12 4.77Z"
            />
          </svg>
          {pending ? 'Opening Google…' : label}
        </button>
      </form>
      {state.status === 'error' && state.message ? (
        <FormMessage className="mt-3">{state.message}</FormMessage>
      ) : null}
    </div>
  )
}
