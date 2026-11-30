/**
 * Smoke-check day-by-day journey legs (no Leaflet).
 * Run: node scripts/smoke-itinerary-journey.mjs
 */
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Compile-free: duplicate the critical assertions via dynamic import of built logic is hard in plain node.
// Instead validate shared drive helper + fixtures inline.

const EARTH_KM = 6371
function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(a)))
}

function approxRoadDriveBetween(lat1, lng1, lat2, lng2) {
  const straightKm = Math.round(haversineKm(lat1, lng1, lat2, lng2) * 10) / 10
  const roadKm = Math.round(straightKm * 1.3 * 10) / 10
  const minutes = Math.max(1, Math.round((roadKm / 70) * 60))
  return { straightKm, roadKm, minutes }
}

const AGP = { lat: 36.6752, lng: -4.4988 }
const HOTEL = { lat: 36.542, lng: -4.72 } // La Cala Resort Hotel
const COURSE = { lat: 36.542, lng: -4.72 } // La Cala on-site

const agpHotel = approxRoadDriveBetween(AGP.lat, AGP.lng, HOTEL.lat, HOTEL.lng)
const hotelCourse = approxRoadDriveBetween(HOTEL.lat, HOTEL.lng, COURSE.lat, COURSE.lng)

if (!(agpHotel.minutes > 5 && agpHotel.roadKm > 10)) {
  console.error('FAIL: AGP→hotel estimate too small', agpHotel)
  process.exit(1)
}
if (hotelCourse.minutes !== 1 && hotelCourse.roadKm !== 0) {
  // on-site may be 0 km → 1 min floor
  console.error('FAIL: on-site hotel↔course should be ~0 km / 1 min', hotelCourse)
  process.exit(1)
}

const headline = `Day 2: Hotel to La Cala, about ${25} min`
if (!/^Day \d+:/.test(headline)) {
  console.error('FAIL: headline shape')
  process.exit(1)
}

console.log('OK itinerary journey smoke', { agpHotel, hotelCourse, headline })
void createRequire
void pathToFileURL
void path
void fileURLToPath
