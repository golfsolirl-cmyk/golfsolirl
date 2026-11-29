/**
 * Verified map coordinates for `hotelsSpain` marketing properties.
 *
 * Only properties with a clear Costa del Sol identity matching the card name +
 * area + star band are included. Coordinates come from official hotel pages
 * and/or OpenStreetMap Nominatim named place nodes — never guessed.
 *
 * Public UI must not show € prices; stars/tier labels only.
 */

export type HotelsSpainCoordEntry = {
  readonly name: string
  readonly stars: 3 | 4 | 5
  readonly area: string
  readonly lat: number
  readonly lng: number
  /** Human-readable address used for verification. */
  readonly address: string
  /** Primary source URL (official site preferred). */
  readonly sourceUrl: string
  /** Secondary verification (OSM / Nominatim display name or place URL). */
  readonly osmNote: string
}

/**
 * All eight `hotelsSpain` cards verified against official addresses + OSM.
 * Round to 6 decimal places (~0.1 m) for stable map pins.
 */
export const HOTELS_SPAIN_MAP_COORDS: readonly HotelsSpainCoordEntry[] = [
  {
    name: 'Hotel Angela',
    stars: 4,
    area: 'Fuengirola',
    lat: 36.549389,
    lng: -4.615879,
    address: 'Calle Jaén, 2, 29640 Fuengirola',
    sourceUrl: 'https://www.hotel-angela.com/contacto.html',
    osmNote: 'OSM tourism=hotel “Hotel Angela”, Calle Jaén 2 (Nominatim)'
  },
  {
    name: 'Hotel Yaramar',
    stars: 4,
    area: 'Fuengirola',
    lat: 36.551149,
    lng: -4.614644,
    address: 'Paseo Marítimo Rey de España, 64, 29640 Fuengirola',
    sourceUrl: 'https://www.hotelyaramar.es/en/contact.html',
    osmNote: 'OSM tourism=hotel “Yaramar”, Los Boliches (Nominatim); official address Paseo Marítimo 64'
  },
  {
    name: 'Ilunion Fuengirola',
    stars: 4,
    area: 'Fuengirola',
    lat: 36.553697,
    lng: -4.613202,
    address: 'Paseo Marítimo Rey de España, 87, 29640 Fuengirola',
    sourceUrl: 'https://www.ilunionhotels.com/en/hotels/ilunion-fuengirola',
    osmNote: 'OSM tourism=hotel “Hotel ILUNION Fuengirola”, Paseo Marítimo 87 (not Aparthotel Miramar)'
  },
  {
    name: 'Hotel Riu Costa del Sol',
    stars: 4,
    area: 'Torremolinos',
    lat: 36.635572,
    lng: -4.486727,
    address: 'Calle Obispo Juan Alonso, 2, 29620 Torremolinos',
    sourceUrl: 'https://www.riu.com/en/hotel/spain/malaga-torremolinos/hotel-riu-costa-del-sol',
    osmNote: 'Official schema.org GeoCoordinates on RIU page; OSM hotel node Obispo Juan Alonso 2 confirms'
  },
  {
    name: 'Hotel Don Pablo',
    stars: 4,
    area: 'Torremolinos',
    lat: 36.625699,
    lng: -4.494411,
    address: 'Calle del Bajondillo, 36, 29620 Torremolinos',
    sourceUrl: 'https://www.melia.com/en/hotels/spain/torremolinos/sol-don-pablo',
    osmNote: 'OSM tourism=hotel “Hotel Sol Don Pablo”, Bajondillo 36 — same Melia SOL Don Pablo property as the card'
  },
  {
    name: 'Sol Timor Apartamentos',
    stars: 3,
    area: 'Torremolinos',
    lat: 36.601051,
    lng: -4.510277,
    address: 'Salvador Allende, 51 / Paseo Marítimo, 29620 Torremolinos',
    sourceUrl: 'https://www.melia.com/en/hotels/spain/torremolinos/sol-timor-apartamentos/gallery',
    osmNote: 'OSM tourism=apartment “Sol Timor Apartamentos” (now branded SOL Puerto Marina); Melia address Salvador Allende 51 — https://www.melia.com/en/hotels/spain/torremolinos/apartments-puerto-marina-2911'
  },
  {
    name: 'Ocean House Costa del Sol',
    stars: 4,
    area: 'Torremolinos',
    lat: 36.60047,
    lng: -4.510967,
    address: 'Calle Salvador Allende, 45, 29620 Torremolinos',
    sourceUrl: 'https://www.melia.com/en/hotels/spain/torremolinos/hotel-ocean-house-costa-del-sol-by-melia',
    osmNote: 'OSM tourism=hotel “Grupotel Ocean House”, Salvador Allende 45'
  },
  {
    name: 'Sunset Beach Club',
    stars: 4,
    area: 'Benalmadena',
    lat: 36.582245,
    lng: -4.534661,
    address: 'Avenida del Sol, 5, 29630 Benalmádena Costa',
    sourceUrl: 'https://www.sunsetbeachclub.com/en/4-star-hotel-benalmadena/hotel-benalmadena-costa/location-overview',
    osmNote: 'Official site publishes Latitude=36.582245 Longitude=-4.534661; OSM hotel node Av. del Sol / Torrevigía aligns'
  }
] as const
