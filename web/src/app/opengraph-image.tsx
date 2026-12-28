import { ImageResponse } from 'next/og'

import { siteConfig } from '@/config/site'

export const alt = `${siteConfig.name} — ${siteConfig.tagline}`
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

/**
 * Branded fallback social card. Listing detail metadata points here whenever a
 * room has no uploaded photo, so shared links never end up with an empty image.
 * Generated at build time with system fonts (no network fetch needed).
 */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px',
          background:
            'radial-gradient(circle at 85% 12%, rgba(232,117,87,0.38), transparent 46%), linear-gradient(140deg, #1d1410 0%, #2a1c16 58%, #17100d 100%)',
          color: '#f6ede4',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: 999,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#e87557',
              color: '#1d1410',
              fontSize: 30,
              fontWeight: 700,
            }}
          >
            R
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 34, fontWeight: 700, letterSpacing: -1 }}>Roomi</span>
            <span style={{ fontSize: 20, color: '#d8b9a6' }}>Student rooms near campus</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 960 }}>
          <span
            style={{
              fontSize: 72,
              fontWeight: 700,
              lineHeight: 1.04,
              letterSpacing: -2.5,
            }}
          >
            Find your room.
            <br />
            Live your dream.
          </span>
          <span style={{ fontSize: 28, color: '#e6cdbb', lineHeight: 1.3 }}>
            Verified PGs, rooms and flats around SRM Ramapuram, Chennai — clear prices, real
            photos, inquiries inside Roomi.
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 22, color: '#d8b9a6' }}>
          <span style={{ width: 12, height: 12, borderRadius: 999, background: '#e87557' }} />
          <span>roomi.app · {siteConfig.primaryCollege.shortName}</span>
        </div>
      </div>
    ),
    size,
  )
}
