/** Earth radius in km for haversine. */
const EARTH_KM = 6371

/** Assumed average road speed for rough ETA from straight-line distance only. */
const ASSUMED_ROAD_KMH = 55

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(a)))
}

/**
 * Approximate drive minutes from straight-line distance only.
 * Always present as rough guidance — never as a scheduled ETA.
 */
export function approxDriveMinutesFromStraightLine(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): { readonly km: number; readonly minutes: number } {
  const km = haversineKm(lat1, lng1, lat2, lng2)
  const minutes = Math.max(5, Math.round((km / ASSUMED_ROAD_KMH) * 60))
  return { km: Math.round(km * 10) / 10, minutes }
}

export const APPROX_DRIVE_DISCLAIMER =
  'Approx. drive time from straight-line distance only — not live traffic or a guaranteed ETA.' as const
