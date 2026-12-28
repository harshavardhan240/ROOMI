import { NextResponse } from 'next/server'

import { getViewer } from '@/lib/auth/session'
import { getListingPage } from '@/lib/listings-cache'
import { InvalidListingCursorError } from '@/lib/listings-query'
import { parseListingApiFilters } from '@/lib/listings-query'
import { loadSavedListingIds } from '@/lib/listings-saved'
import { hasSupabaseEnv } from '@/lib/env'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const PRIVATE_HEADERS = {
  'Cache-Control': 'private, no-store',
} as const

function badRequest(error: 'invalid_query' | 'invalid_cursor', message: string) {
  return NextResponse.json({ error, message }, { status: 400, headers: PRIVATE_HEADERS })
}

/**
 * Browse/search endpoint used by the client for filter changes, debounced
 * text search and cursor pagination. The database call itself is cached for
 * 60s under the `listings` tag; only the per-user saved-id lookup is uncached.
 */
export async function GET(request: Request) {
  const parsed = parseListingApiFilters(new URL(request.url).searchParams)
  if (!parsed.ok) {
    return badRequest(
      parsed.error,
      parsed.error === 'invalid_cursor'
        ? 'That page link is no longer valid. Refresh the results.'
        : 'Some search filters are invalid. Adjust them and try again.',
    )
  }

  let result
  try {
    result = await getListingPage(parsed.filters, parsed.cursor)
  } catch (error) {
    if (error instanceof InvalidListingCursorError) {
      return badRequest('invalid_cursor', 'That page link is no longer valid. Refresh the results.')
    }
    console.error('[api/listings] search failed')
    return NextResponse.json(
      { error: 'search_failed', message: 'Rooms could not be loaded right now.' },
      { status: 500, headers: PRIVATE_HEADERS },
    )
  }

  let savedIds: string[] = []
  if (hasSupabaseEnv) {
    try {
      const viewer = await getViewer()
      if (viewer?.role === 'student') {
        const supabase = await createClient()
        savedIds = await loadSavedListingIds(
          supabase,
          viewer.id,
          result.items.map((item) => item.id),
        )
      }
    } catch (error) {
      console.error('[api/listings] saved lookup skipped')
      void error
    }
  }

  return NextResponse.json(
    {
      items: result.items,
      nextCursor: result.nextCursor,
      savedIds,
    },
    { status: 200, headers: PRIVATE_HEADERS },
  )
}
