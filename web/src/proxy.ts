import type { NextRequest } from 'next/server'

import { updateSession } from '@/lib/supabase/middleware'

/**
 * Next.js 16 calls the network-boundary file `proxy.ts` (it replaced
 * `middleware.ts` in Next 16). It refreshes the Supabase session, protects
 * authenticated routes and enforces role gates on every matched request.
 */
export async function proxy(request: NextRequest) {
  return updateSession(request)
}

export const config = {
  matcher: [
    /*
     * Run on every request except static assets, image optimisation and files
     * with an extension (images, fonts, sitemap, robots, etc.).
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml)$).*)',
  ],
}
