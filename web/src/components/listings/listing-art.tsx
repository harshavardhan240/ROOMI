export const LISTING_ART_VARIANTS = ['dusk', 'dawn', 'mint', 'peach', 'lilac', 'sand'] as const

export type ListingArtVariant = (typeof LISTING_ART_VARIANTS)[number]

interface Palette {
  wall: string
  wallDeep: string
  floor: string
  floorDeep: string
  bed: string
  blanket: string
  accent: string
  sky: string
  skyDeep: string
  plant: string
  glow: string
  curtain: string
  mirror: boolean
}

const PALETTES: Record<ListingArtVariant, Palette> = {
  dusk: {
    wall: '#2e2420',
    wallDeep: '#493830',
    floor: '#3a2a22',
    floorDeep: '#261a15',
    bed: '#e8d7c2',
    blanket: '#c96045',
    accent: '#f0a35c',
    sky: '#5f6f96',
    skyDeep: '#e3a27c',
    plant: '#7c9a6f',
    glow: '#f2b16e',
    curtain: '#d9c7b4',
    mirror: false,
  },
  dawn: {
    wall: '#3a2620',
    wallDeep: '#5c3a2e',
    floor: '#412d23',
    floorDeep: '#2a1b15',
    bed: '#f0dfca',
    blanket: '#e87557',
    accent: '#f6b865',
    sky: '#d27a5e',
    skyDeep: '#f4c08d',
    plant: '#8a9d6e',
    glow: '#ffd08a',
    curtain: '#e3cdb8',
    mirror: true,
  },
  mint: {
    wall: '#23302a',
    wallDeep: '#385045',
    floor: '#342b21',
    floorDeep: '#211a14',
    bed: '#e7dccb',
    blanket: '#7aa58b',
    accent: '#f1b05c',
    sky: '#6f8f9f',
    skyDeep: '#e9c58e',
    plant: '#79a783',
    glow: '#f6cf8d',
    curtain: '#d9d4c4',
    mirror: false,
  },
  peach: {
    wall: '#3b2a22',
    wallDeep: '#6a4534',
    floor: '#3f2c22',
    floorDeep: '#281a14',
    bed: '#f1e2cf',
    blanket: '#e2814e',
    accent: '#f5b45f',
    sky: '#d78a6d',
    skyDeep: '#f3c79a',
    plant: '#869b6c',
    glow: '#fad198',
    curtain: '#ead3bd',
    mirror: true,
  },
  lilac: {
    wall: '#2e2735',
    wallDeep: '#4e435c',
    floor: '#392d28',
    floorDeep: '#241b18',
    bed: '#ebe0d5',
    blanket: '#9a7cb8',
    accent: '#f3af62',
    sky: '#7d7fa8',
    skyDeep: '#e4b195',
    plant: '#7f9f7e',
    glow: '#f4c98f',
    curtain: '#ded2df',
    mirror: false,
  },
  sand: {
    wall: '#332a20',
    wallDeep: '#594733',
    floor: '#3e2e21',
    floorDeep: '#261c14',
    bed: '#f0e2cb',
    blanket: '#c9913e',
    accent: '#f2aa4a',
    sky: '#7d8fa6',
    skyDeep: '#e8ba8a',
    plant: '#829765',
    glow: '#f5cc87',
    curtain: '#e6d5bc',
    mirror: true,
  },
}

/**
 * Illustrated warm-evening room art used until real listing photos arrive from
 * Supabase Storage. Six palettes × two orientations keep a grid from looking
 * cloned.
 */
export function ListingArt({
  variant,
  className,
}: {
  variant: ListingArtVariant
  className?: string
}) {
  const palette = PALETTES[variant]

  return (
    <svg
      viewBox="0 0 640 480"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden
      focusable="false"
    >
      <g transform={palette.mirror ? 'translate(640 0) scale(-1 1)' : undefined}>
        <rect width="640" height="480" fill={palette.wall} />
        <rect y="360" width="640" height="120" fill={palette.floor} />
        <rect y="356" width="640" height="4" fill={palette.floorDeep} opacity="0.55" />
        <circle cx="520" cy="70" r="170" fill={palette.glow} opacity="0.16" />

        {/* Window */}
        <g>
          <rect x="378" y="54" width="208" height="168" rx="18" fill={palette.curtain} opacity="0.7" />
          <rect x="388" y="64" width="188" height="148" rx="12" fill={palette.sky} />
          <rect x="388" y="150" width="188" height="62" fill={palette.skyDeep} opacity="0.4" />
          <circle cx="532" cy="108" r="36" fill={palette.accent} opacity="0.28" />
          <circle cx="532" cy="108" r="20" fill={palette.accent} />
          <g fill={palette.curtain} opacity="0.55">
            <ellipse cx="432" cy="112" rx="26" ry="9" />
            <ellipse cx="452" cy="106" rx="16" ry="8" />
            <ellipse cx="508" cy="176" rx="24" ry="8" opacity="0.8" />
          </g>
          <rect x="478" y="64" width="8" height="148" fill={palette.curtain} opacity="0.72" />
          <rect x="388" y="134" width="188" height="8" fill={palette.curtain} opacity="0.72" />
          <rect x="372" y="216" width="220" height="10" rx="5" fill={palette.curtain} opacity="0.82" />
          <path
            d="M366 54 Q392 54 392 82 L392 216 L366 216 Z"
            fill={palette.curtain}
            opacity="0.38"
          />
          <path
            d="M598 54 Q572 54 572 82 L572 216 L598 216 Z"
            fill={palette.curtain}
            opacity="0.38"
          />
        </g>

        {/* Fairy lights */}
        <path
          d="M60 48 Q210 96 360 54"
          stroke={palette.curtain}
          strokeWidth="1.5"
          fill="none"
          opacity="0.35"
        />
        <g fill={palette.accent}>
          <circle cx="92" cy="57" r="3.4" />
          <circle cx="142" cy="70" r="3.4" opacity="0.85" />
          <circle cx="198" cy="78" r="3.4" />
          <circle cx="256" cy="78" r="3.4" opacity="0.8" />
          <circle cx="312" cy="68" r="3.4" />
        </g>

        {/* Poster */}
        <g>
          <rect x="70" y="72" width="118" height="142" rx="8" fill={palette.bed} opacity="0.16" />
          <rect x="78" y="80" width="102" height="126" rx="4" fill={palette.skyDeep} opacity="0.82" />
          <path
            d="M94 190 L94 138 Q94 110 129 110 Q164 110 164 138 L164 190 Z"
            fill={palette.accent}
            opacity="0.9"
          />
          <circle cx="129" cy="128" r="10" fill={palette.wall} />
          <circle cx="148" cy="150" r="4" fill={palette.curtain} opacity="0.85" />
        </g>

        {/* Rug */}
        <ellipse cx="330" cy="430" rx="250" ry="42" fill={palette.floorDeep} opacity="0.45" />
        <ellipse cx="330" cy="430" rx="205" ry="30" fill={palette.blanket} opacity="0.22" />

        {/* Bed */}
        <g>
          <rect x="44" y="246" width="16" height="140" rx="8" fill={palette.wallDeep} />
          <rect x="58" y="318" width="252" height="66" rx="16" fill={palette.wallDeep} opacity="0.75" />
          <rect x="64" y="302" width="240" height="50" rx="18" fill={palette.bed} />
          <rect x="82" y="288" width="74" height="27" rx="12" fill={palette.bed} />
          <path
            d="M154 302 Q218 284 298 302 L298 338 Q218 324 154 338 Z"
            fill={palette.blanket}
          />
          <path
            d="M164 310 Q220 296 288 310"
            stroke={palette.bed}
            strokeWidth="3"
            opacity="0.35"
            fill="none"
            strokeLinecap="round"
          />
          <rect x="70" y="384" width="10" height="16" rx="4" fill={palette.wallDeep} />
          <rect x="288" y="384" width="10" height="16" rx="4" fill={palette.wallDeep} />
        </g>

        {/* Nightstand + lamp */}
        <g>
          <rect x="320" y="326" width="66" height="58" rx="10" fill={palette.wallDeep} opacity="0.8" />
          <rect x="316" y="318" width="74" height="10" rx="5" fill={palette.wallDeep} />
          <circle cx="347" cy="300" r="28" fill={palette.glow} opacity="0.5" />
          <rect x="344" y="290" width="5" height="28" fill={palette.wallDeep} />
          <path d="M334 290 L360 290 L354 276 L340 276 Z" fill={palette.accent} />
          <rect x="336" y="306" width="22" height="6" rx="2" fill={palette.blanket} />
        </g>

        {/* Plant */}
        <g>
          <path d="M556 340 L594 340 L588 392 L562 392 Z" fill={palette.accent} opacity="0.9" />
          <path
            d="M575 340 Q570 300 552 288"
            stroke={palette.plant}
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M575 340 Q580 296 598 282"
            stroke={palette.plant}
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
          />
          <ellipse
            cx="550"
            cy="284"
            rx="14"
            ry="8"
            fill={palette.plant}
            transform="rotate(-35 550 284)"
          />
          <ellipse
            cx="600"
            cy="280"
            rx="14"
            ry="8"
            fill={palette.plant}
            transform="rotate(30 600 280)"
          />
          <ellipse cx="575" cy="270" rx="12" ry="8" fill={palette.plant} />
        </g>
      </g>
    </svg>
  )
}
