/**
 * Multi-image galleries for hotels — only assets already under public/images.
 * Most properties currently have a single card image; the structure accepts more
 * when the client adds photography.
 */

import { hotelsSpain } from '../pages/golf-experience/data/hotels'

export interface HotelMedia {
  readonly name: string
  readonly images: readonly string[]
}

const EXTRA_STAY_PLATES: Readonly<Record<string, readonly string[]>> = {
  'Hotel Angela': ['/images/ge-premium-resort-hotel-hero.webp'],
  'Hotel Yaramar': ['/images/destinations/marbella-golf-holiday-costa-del-sol.webp'],
  'Ilunion Fuengirola': ['/images/ge-premium-resort-hotel-hero.webp'],
  'Hotel Riu Costa del Sol': ['/images/destinations/malaga-golf-holiday-costa-del-sol.webp'],
  'Hotel Don Pablo': ['/images/destinations/malaga-golf-holiday-costa-del-sol.webp'],
  'Sol Timor Apartamentos': ['/images/ge-premium-resort-hotel-hero.webp'],
  'Ocean House Costa del Sol': ['/images/destinations/malaga-golf-holiday-costa-del-sol.webp'],
  'Sunset Beach Club': ['/images/destinations/marbella-golf-holiday-costa-del-sol.webp']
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
