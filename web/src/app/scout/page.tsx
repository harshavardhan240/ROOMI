import { redirect } from 'next/navigation'

/**
 * Legacy browse path. Old links and bookmarks land on `/listings` with any
 * query parameters preserved.
 */
export default async function ScoutPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      for (const item of value) query.append(key, item)
    } else if (typeof value === 'string') {
      query.set(key, value)
    }
  }
  const search = query.toString()
  redirect(search ? `/listings?${search}` : '/listings')
}
