/**
 * Shared Leaflet helpers for simple transfer / journey maps
 * (quote mini-map + day-by-day itinerary map).
 */

import type { LatLngExpression } from 'leaflet'

/** Esri Light Gray Canvas — muted out of the box (allowlisted in vercel.json). */
export const GSOL_LIGHT_GRAY_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'

export const GSOL_LIGHT_GRAY_TILE_ATTR = 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ'

export const GSOL_ROUTE_COLOR_AIRPORT = '#c9a227'
export const GSOL_ROUTE_COLOR_COURSE = '#0b3b2c'

/** Gentle quadratic curve between two points — visual only, not a road route. */
export function curvedLatLngs(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
  steps = 16
): LatLngExpression[] {
  const midLat = (a.lat + b.lat) / 2
  const midLng = (a.lng + b.lng) / 2
  const dx = b.lng - a.lng
  const dy = b.lat - a.lat
  const ctrlLat = midLat + dx * 0.16
  const ctrlLng = midLng - dy * 0.16
  const pts: LatLngExpression[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const u = 1 - t
    pts.push([
      u * u * a.lat + 2 * u * t * ctrlLat + t * t * b.lat,
      u * u * a.lng + 2 * u * t * ctrlLng + t * t * b.lng
    ])
  }
  return pts
}

export function aboutDriveMinutesPhrase(minutes: number): string {
  return `about ${minutes} min`
}
