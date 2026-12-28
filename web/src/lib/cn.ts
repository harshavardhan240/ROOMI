/**
 * Tiny class-name joiner. Keeps components readable without pulling in clsx.
 */
export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ')
}
