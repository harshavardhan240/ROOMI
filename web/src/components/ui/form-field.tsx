import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'

import { cn } from '@/lib/cn'

export const inputClass =
  'min-h-12 w-full rounded-full border border-foreground/15 bg-background/60 px-5 text-sm text-foreground placeholder:text-muted/60 transition-colors focus:border-accent aria-[invalid=true]:border-danger/70'

export const labelClass = 'block text-xs font-medium tracking-[0.01em] text-foreground/90'

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="mt-1.5 px-2 text-xs leading-5 text-danger">
      {message}
    </p>
  )
}

export interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  hint?: string
  containerClassName?: string
  trailing?: ReactNode
}

export function FormField({
  id,
  label,
  error,
  hint,
  className,
  containerClassName,
  trailing,
  ...props
}: FormFieldProps) {
  if (!id) throw new Error('FormField requires an id.')
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ')

  return (
    <div className={containerClassName}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {trailing ? (
        <div className="relative mt-2">
          <input
            id={id}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy || undefined}
            className={cn(inputClass, 'pr-14', className)}
            {...props}
          />
          <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>
        </div>
      ) : (
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(inputClass, 'mt-2', className)}
          {...props}
        />
      )}
      {hint ? (
        <p id={hintId} className="mt-1.5 px-2 text-xs leading-5 text-muted">
          {hint}
        </p>
      ) : null}
      <FieldError id={errorId} message={error} />
    </div>
  )
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  error?: string
  hint?: string
  containerClassName?: string
  children: ReactNode
}

export function SelectField({
  id,
  label,
  error,
  hint,
  className,
  containerClassName,
  children,
  ...props
}: SelectFieldProps) {
  if (!id) throw new Error('SelectField requires an id.')
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ')

  return (
    <div className={containerClassName}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn(inputClass, 'mt-2 pr-10', className)}
        {...props}
      >
        {children}
      </select>
      {hint ? (
        <p id={hintId} className="mt-1.5 px-2 text-xs leading-5 text-muted">
          {hint}
        </p>
      ) : null}
      <FieldError id={errorId} message={error} />
    </div>
  )
}

interface TextareaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  error?: string
  hint?: string
  containerClassName?: string
}

export function TextareaField({
  id,
  label,
  error,
  hint,
  className,
  containerClassName,
  ...props
}: TextareaFieldProps) {
  if (!id) throw new Error('TextareaField requires an id.')
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ')

  return (
    <div className={containerClassName}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn(
          'mt-2 min-h-28 w-full rounded-3xl border border-foreground/15 bg-background/60 px-5 py-3.5 text-sm leading-6 text-foreground placeholder:text-muted/60 transition-colors focus:border-accent aria-[invalid=true]:border-danger/70',
          className,
        )}
        {...props}
      />
      {hint ? (
        <p id={hintId} className="mt-1.5 px-2 text-xs leading-5 text-muted">
          {hint}
        </p>
      ) : null}
      <FieldError id={errorId} message={error} />
    </div>
  )
}
