import { describe, expect, it } from 'vitest'

import { isValidCoordinate, parseMapsLinkCoordinates } from './maps'

describe('parseMapsLinkCoordinates', () => {
  it('reads coordinates from Google Maps @ links', () => {
    expect(
      parseMapsLinkCoordinates('https://www.google.com/maps/@13.0337,80.1794,17z'),
    ).toEqual({ latitude: 13.0337, longitude: 80.1794 })
  })

  it('reads coordinates from query parameters and place data', () => {
    expect(parseMapsLinkCoordinates('https://maps.google.com/?q=13.02,80.17')).toEqual({
      latitude: 13.02,
      longitude: 80.17,
    })
    expect(
      parseMapsLinkCoordinates(
        'https://www.google.com/maps/place/Roomi/@13.03,80.18,17z/data=!3d13.04!4d80.19',
      ),
    ).toEqual({ latitude: 13.04, longitude: 80.19 })
    expect(parseMapsLinkCoordinates('https://maps.google.com/?ll=12.99,80.21')).toEqual({
      latitude: 12.99,
      longitude: 80.21,
    })
  })

  it('accepts a plain coordinate pair', () => {
    expect(parseMapsLinkCoordinates('13.05, 80.16')).toEqual({
      latitude: 13.05,
      longitude: 80.16,
    })
  })

  it('accepts valid coordinates outside India', () => {
    expect(parseMapsLinkCoordinates('https://www.google.com/maps/@51.5,-0.12,17z')).toEqual({
      latitude: 51.5,
      longitude: -0.12,
    })
  })

  it('returns null for short links and invalid coordinates', () => {
    expect(parseMapsLinkCoordinates('https://maps.app.goo.gl/abc123')).toBeNull()
    expect(parseMapsLinkCoordinates('https://www.google.com/maps/@91,0,17z')).toBeNull()
    expect(parseMapsLinkCoordinates('https://www.google.com/maps/@0,181,17z')).toBeNull()
    expect(parseMapsLinkCoordinates('')).toBeNull()
  })
})

describe('isValidCoordinate', () => {
  it('accepts coordinates anywhere in the world within valid bounds', () => {
    expect(isValidCoordinate(13.03, 80.17)).toBe(true)
    expect(isValidCoordinate(51.5, -0.12)).toBe(true)
    expect(isValidCoordinate(-33.86, 151.2)).toBe(true)
    expect(isValidCoordinate(90, 180)).toBe(true)
    expect(isValidCoordinate(-90, -180)).toBe(true)
  })

  it('rejects out-of-range and non-finite values', () => {
    expect(isValidCoordinate(91, 80)).toBe(false)
    expect(isValidCoordinate(-91, 80)).toBe(false)
    expect(isValidCoordinate(13, 181)).toBe(false)
    expect(isValidCoordinate(13, -181)).toBe(false)
    expect(isValidCoordinate(Number.NaN, 80)).toBe(false)
  })
})
