import type { NextConfig } from 'next'

const imageRemotePatterns: NonNullable<NextConfig['images']>['remotePatterns'] = []

// Supabase Storage serves listing photos and avatars. Configure the host from
// the public project URL so local, staging and production stay in sync.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
if (supabaseUrl) {
  try {
    const parsed = new URL(supabaseUrl)
    imageRemotePatterns.push({
      protocol: parsed.protocol === 'http:' ? 'http' : 'https',
      hostname: parsed.hostname,
      pathname: '/storage/v1/object/public/**',
    })
  } catch {
    // Invalid values are reported by the env validator at runtime.
  }
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@roomi/shared'],
  experimental: {
    authInterrupts: true,
  },
  images: {
    remotePatterns: imageRemotePatterns,
  },
}

export default nextConfig
