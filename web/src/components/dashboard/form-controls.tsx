'use client'

import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { useFormStatus } from 'react-dom'
import { Loader2 } from 'lucide-react'

import { buttonClass, type ButtonVariant } from '@/components/dashboard/ui'
import { cn } from '@/lib/cn'

export function SubmitButton({
  children,
  pendingLabel,
  variant = 'primary',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode
  pendingLabel?: string
  variant?: ButtonVariant
}) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending || props.disabled}
      aria-disabled={pending || props.disabled ? true : undefined}
      className={cn(buttonClass(variant), className)}
      {...props}
    >
      {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
      {pending ? (pendingLabel ?? children) : children}
    </button>
  )
}

export function ConfirmSubmitButton({
  children,
  confirmMessage,
  variant = 'danger',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode
  confirmMessage: string
  variant?: ButtonVariant
}) {
  return (
    <button
      type="submit"
      className={cn(buttonClass(variant), className)}
      onClick={(event) => {
        if (!window.confirm(confirmMessage)) event.preventDefault()
      }}
      {...props}
    >
      {children}
    </button>
  )
}
