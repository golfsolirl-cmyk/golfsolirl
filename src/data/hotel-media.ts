/**
 * Multi-image galleries for hotels — only assets already under public/images.
 * Prefer past-customer gallery plates over repeated destination stock.
 */

import { hotelsSpain } from '../pages/golf-experience/data/hotels'

export interface HotelMedia {
  readonly name: string
  readonly images: readonly string[]
}

const EXTRA_STAY_PLATES: Readonly<Record<string, readonly string[]>> = {
  'Hotel Angela': ['/images/customer-trips/hotel-terrace.jpg'],
  'Hotel Yaramar': ['/images/customer-trips/resort-gardens.jpg'],
  'Ilunion Fuengirola': ['/images/customer-trips/sotogrande.jpg'],
  'Hotel Riu Costa del Sol': ['/images/customer-trips/hotel-terrace.jpg'],
  'Hotel Don Pablo': ['/images/customer-trips/sol-don-pablo.jpg'],
  'Sol Timor Apartamentos': ['/images/customer-trips/resort-gardens.jpg'],
  'Ocean House Costa del Sol': ['/images/customer-trips/sotogrande.jpg'],
  'Sunset Beach Club': ['/images/customer-trips/hotel-terrace.jpg']
}

function buildHotelMedia(): Readonly<Record<string, HotelMedia>> {
  const out: Record<string, HotelMedia> = {}
  for (const hotel of hotelsSpain) {
    const extras = EXTRA_STAY_PLATES[hotel.name] ?? []
    const images = [hotel.image, ...extras.filter((src) => src !== hotel.image)]
    out[hotel.name] = { name: hotel.name, images }
  }
  return out
}

export const HOTEL_MEDIA_BY_NAME: Readonly<Record<string, HotelMedia>> = buildHotelMedia()

export function getHotelMedia(name: string): HotelMedia | null {
  return HOTEL_MEDIA_BY_NAME[name] ?? null
}
