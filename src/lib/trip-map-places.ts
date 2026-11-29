import { COURSES, type CoastalCourse } from '../data/coastal-golf-data'
import { coursesSpain } from '../pages/golf-experience/data/courses'
import { hotelsSpain } from '../pages/golf-experience/data/hotels'
import { placeNamesMatch } from './normalize-place-name'
import { getUniqueMapHotels, MALAGA_AIRPORT_PIN, type MapHotelPin } from './unique-map-hotels'
import { haversineKm } from './approx-drive-minutes'
import { buildTripQuoteHref } from './trip-quote-services'

const fairway = '/images/ge-premium-golf-fairway-coastal.webp'
const valley = '/images/courses/marbella-golf-valley-corridor.webp'
const sotogrande = '/images/courses/sotogrande-golf-corridor.webp'
const mijas = '/images/courses/mijas-fuengirola-golf-corridor.webp'
const estepona = '/images/destinations/estepona-golf-holiday-costa-del-sol.webp'
const resort = '/images/ge-premium-resort-hotel-hero.webp'
const agpPhoto = '/images/transfers/malaga-airport-golf-transfers.webp'

export type TripMapFilter = 'both' | 'courses' | 'hotels'

export type TripMapPlaceKind = 'course' | 'hotel' | 'airport'

export interface TripMapPlace {
  readonly id: string
  readonly kind: TripMapPlaceKind
  readonly name: string
  readonly area: string
  readonly lat: number
  readonly lng: number
  readonly photo: string
  readonly photoAlt: string
  /** Straight-line km from AGP; null for the airport itself. */
  readonly approxKmFromAgp: number | null
  readonly detailsHref: string
  readonly quoteHref: string
}

const COURSE_DETAIL_BY_ID: Readonly<Record<string, string>> = {
  valderrama: '/golf-courses/valderrama',
  fincacortesin: '/golf-courses/finca-cortesin',
  lacala: '/golf-courses/la-cala-campo-america',
  chaparral: '/golf-courses/el-chaparral',
  cabopino: '/golf-courses/cabopino',
  losnaranjos: '/golf-courses/los-naranjos',
  lasbrisas: '/golf-courses/las-brisas',
  valleromano: '/golf-courses/valle-romano',
  lauro: '/golf-courses/lauro',
  elparaiso: '/golf-courses/atalaya',
  sotogrande: '/golf-courses/sotogrande',
  sanroque: '/golf-courses/alcaidesa',
  lahacienda: '/golf-courses/alcaidesa'
}

function courseAreaHref(course: CoastalCourse): string {
  if (['Benalmádena', 'Alhaurín de la Torre', 'Mijas Costa', 'Mijas'].includes(course.region)) {
    return '/golf-courses/mijas-fuengirola'
  }
  if (['Marbella East', 'Marbella', 'Nueva Andalucía'].includes(course.region)) {
    return '/golf-courses/marbella-golf-valley'
  }
  return '/golf-courses/sotogrande'
}

function coursePhoto(course: CoastalCourse): string {
  const card = coursesSpain.find((c) => placeNamesMatch(c.name, course.name))
  if (card?.image) return card.image
  if (['Benalmádena', 'Alhaurín de la Torre', 'Mijas Costa', 'Mijas'].includes(course.region)) return mijas
  if (['Marbella East', 'Marbella', 'Nueva Andalucía'].includes(course.region)) return valley
  if (['Estepona', 'Casares'].includes(course.region)) return estepona
  if (['Sotogrande', 'San Roque'].includes(course.region)) return sotogrande
  return fairway
}

function hotelPhoto(hotel: MapHotelPin): string {
  const card = hotelsSpain.find((h) => placeNamesMatch(h.name, hotel.name))
  return card?.image ?? resort
}

function roundKm(km: number): number {
  return Math.round(km * 10) / 10
}

export function buildTripMapPlaces(): readonly TripMapPlace[] {
  const airport: TripMapPlace = {
    id: MALAGA_AIRPORT_PIN.id,
    kind: 'airport',
    name: MALAGA_AIRPORT_PIN.name,
    area: 'Arrivals · Meet & Greet',
    lat: MALAGA_AIRPORT_PIN.lat,
    lng: MALAGA_AIRPORT_PIN.lng,
    photo: agpPhoto,
    photoAlt: 'Málaga Airport transfers for Irish golf groups',
    approxKmFromAgp: null,
    detailsHref: '/services/transport',
    quoteHref: buildTripQuoteHref({
      from: 'trip-map',
      transfers: true,
      accommodation: true,
      golf: true
    })
  }

  const courses: TripMapPlace[] = COURSES.map((course) => {
    const km = haversineKm(
      MALAGA_AIRPORT_PIN.lat,
      MALAGA_AIRPORT_PIN.lng,
      course.lat,
      course.lng
    )
    return {
      id: course.id,
      kind: 'course' as const,
      name: course.name,
      area: course.region,
      lat: course.lat,
      lng: course.lng,
      photo: coursePhoto(course),
      photoAlt: `${course.name} on the Costa del Sol`,
      approxKmFromAgp: roundKm(km),
      detailsHref: COURSE_DETAIL_BY_ID[course.id] ?? courseAreaHref(course),
      quoteHref: buildTripQuoteHref({
        from: 'trip-map',
        courses: [course.name],
        golf: true,
        transfers: true,
        accommodation: true
      })
    }
  })

  const hotels: TripMapPlace[] = getUniqueMapHotels().map((hotel) => {
    const km = haversineKm(
      MALAGA_AIRPORT_PIN.lat,
      MALAGA_AIRPORT_PIN.lng,
      hotel.lat,
      hotel.lng
    )
    return {
      id: hotel.id,
      kind: 'hotel' as const,
      name: hotel.name,
      area: `${hotel.stars}★ accommodation`,
      lat: hotel.lat,
      lng: hotel.lng,
      photo: hotelPhoto(hotel),
      photoAlt: `${hotel.name} accommodation`,
      approxKmFromAgp: roundKm(km),
      detailsHref: '/accommodation',
      quoteHref: buildTripQuoteHref({
        from: 'trip-map',
        hotels: [hotel.name],
        accommodation: true,
        transfers: true,
        golf: true
      })
    }
  })

  return [airport, ...courses, ...hotels]
}

export function filterTripMapPlaces(
  places: readonly TripMapPlace[],
  filter: TripMapFilter
): readonly TripMapPlace[] {
  return places.filter((place) => {
    if (place.kind === 'airport') return true
    if (filter === 'both') return true
    if (filter === 'courses') return place.kind === 'course'
    return place.kind === 'hotel'
  })
}

/** Initial Costa del Sol frame — AGP to Sotogrande corridor. */
export const TRIP_MAP_BOUNDS: readonly [readonly [number, number], readonly [number, number]] = [
  [36.2, -5.45],
  [36.78, -4.35]
]
