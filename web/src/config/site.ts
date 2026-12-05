import { publicEnv } from '@/lib/env'

export const siteConfig = {
  name: 'Roomi',
  shortName: 'Roomi',
  tagline: 'Find a room before your semester starts.',
  description:
    'Student housing around SRM Ramapuram and Chennai — verified PGs, rooms and flats with real photos, clear prices and direct owner contact.',
  url: publicEnv.siteUrl,
  supportEmail: 'support@roomi.app',
  socials: {
    instagram: null as string | null,
    x: null as string | null,
    linkedin: null as string | null,
  },
  primaryCollege: {
    name: 'SRM Institute of Science and Technology, Ramapuram',
    shortName: 'SRM Ramapuram',
    city: 'Chennai',
    state: 'Tamil Nadu',
    country: 'India',
    // Campus centre, cross-checked against OpenStreetMap (SRM Easwari
    // 13.0337792, 80.1800580; SRM BMS Block Road 13.0328065, 80.1786031)
    // and the Google Maps pin for SRM Ramapuram. Keep in sync with the
    // colleges seed migration.
    latitude: 13.0337,
    longitude: 80.1794,
  },
  featureFlags: {
    maps: true,
    payments: false,
    aiSearch: false,
    roommateFinder: true,
    savedSearches: true,
  },
} as const

export type SiteConfig = typeof siteConfig
