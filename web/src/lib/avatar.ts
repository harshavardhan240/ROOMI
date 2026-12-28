const AVATAR_HUES = [18, 28, 8, 36, 46, 14, 24, 32] as const

export interface AvatarStyle {
  hue: number
  background: string
}

/** FNV-1a — small, fast and stable across renders. */
function hashString(value: string) {
  let hash = 0x811c9dc5
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/** Deterministic warm tint for a user id, used by the monogram avatar. */
export function avatarFor(userId: string): AvatarStyle {
  const hash = hashString(userId || 'roomi')
  const hue = AVATAR_HUES[hash % AVATAR_HUES.length] ?? 18

  return {
    hue,
    background: `hsl(${hue} 38% 26%)`,
  }
}
