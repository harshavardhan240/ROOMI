import { avatarFor } from '@/lib/avatar'
import { cn } from '@/lib/cn'

interface UserAvatarProps {
  userId: string
  name?: string | null
  className?: string
}

function initialsFor(name: string | null | undefined) {
  const parts = (name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
  if (parts.length === 0) return 'R'
  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('')
}

/** Circular monogram avatar with a deterministic warm tint per user id. */
export function UserAvatar({ userId, name, className }: UserAvatarProps) {
  const avatar = avatarFor(userId)

  return (
    <span
      aria-hidden
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-full border border-accent/35 text-[11px] font-bold leading-none tracking-wide',
        className,
      )}
      style={{
        background: avatar.background,
        color: '#f7c9b9',
      }}
    >
      {initialsFor(name)}
    </span>
  )
}
