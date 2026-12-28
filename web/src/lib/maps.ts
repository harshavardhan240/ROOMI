export interface Coordinates {
  latitude: number
  longitude: number
}

export function isValidCoordinate(latitude: number, longitude: number) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  )
}

const COORDINATE_PATTERNS = [
  /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,
  /[?&](?:q|ll|query|destination)=(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/,
  /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/,
  /^(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)$/,
] as const

/**
 * Pulls a latitude/longitude pair out of common Google Maps link formats.
 * Short share links (maps.app.goo.gl/...) do not contain coordinates, so the
 * caller falls back to manual entry.
 */
export function parseMapsLinkCoordinates(value: string): Coordinates | null {
  const trimmed = value.trim()
  if (!trimmed) return null

  for (const pattern of COORDINATE_PATTERNS) {
    const match = trimmed.match(pattern)
    if (!match) continue
    const latitude = Number(match[1])
    const longitude = Number(match[2])
    if (isValidCoordinate(latitude, longitude)) return { latitude, longitude }
  }

  return null
}
