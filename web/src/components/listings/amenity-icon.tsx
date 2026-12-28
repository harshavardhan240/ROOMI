import type { AmenityKey } from '@roomi/shared'
import {
  BatteryCharging,
  Car,
  Cctv,
  Droplets,
  Snowflake,
  UtensilsCrossed,
  WashingMachine,
  Wifi,
  type LucideIcon,
} from 'lucide-react'

const AMENITY_ICONS: Record<AmenityKey, LucideIcon> = {
  wifi: Wifi,
  food: UtensilsCrossed,
  ac: Snowflake,
  laundry: WashingMachine,
  parking: Car,
  hot_water: Droplets,
  cctv: Cctv,
  power_backup: BatteryCharging,
}

export function AmenityIcon({
  amenity,
  className,
}: {
  amenity: AmenityKey
  className?: string
}) {
  const Icon = AMENITY_ICONS[amenity]
  return <Icon className={className} aria-hidden />
}
