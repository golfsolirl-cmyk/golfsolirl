export type TransferFleetPhoto = {
  readonly src: string
  readonly caption: string
  readonly alt: string
  /** True when the frame clearly shows a passenger van / people carrier / minibus. */
  readonly showsVan: boolean
}

/**
 * Real Golf Sol Ireland transfer & fleet photos.
 * Prefer gallery vans without third-party company logos; drop composite
 * marketing banners and digitally branded fleet plates from the strip.
 */
export const TRANSFER_FLEET_PHOTOS: readonly TransferFleetPhoto[] = [
  {
    src: '/images/customer-trips/van-at-la-reserva.jpg',
    caption: 'At the clubhouse',
    alt: 'White Golf Sol Ireland passenger van parked at La Reserva Club with doors open.',
    showsVan: true
  },
  {
    src: '/images/customer-trips/van-doors-open.jpg',
    caption: '8-seater ready',
    alt: 'White Golf Sol Ireland group van with passenger and rear doors open at La Reserva Club.',
    showsVan: true
  },
  {
    src: '/images/customer-trips/van-to-buggy.jpg',
    caption: 'Van to buggy',
    alt: 'Golf bags moving from the transfer van onto a buggy at the clubhouse.',
    showsVan: true
  },
  {
    src: '/images/customer-trips/sunset-bag-drop.jpg',
    caption: 'Last-light drop-off',
    alt: 'Golfers unloading bags from the transfer van beside a clubhouse at sunset.',
    showsVan: true
  },
  {
    src: '/images/customer-trips/bags-at-the-kerb.jpg',
    caption: 'Bags at the kerb',
    alt: 'Three golfers with travel covers beside the Golf Sol van on a Costa del Sol street.',
    showsVan: true
  },
  {
    src: '/images/customer-trips/la-reserva-group.jpg',
    caption: 'Irish group van',
    alt: 'An Irish golf group beside the white Golf Sol van at La Reserva Club.',
    showsVan: true
  },
  {
    src: '/images/golfsol-fleet-sunny-costa-del-sol.webp',
    caption: 'Sunny fleet lineup',
    alt: 'Golf Sol Ireland Mercedes V-Class, saloon and Sprinter minibus lined up beside a Costa del Sol fairway.',
    showsVan: true
  },
  {
    src: '/images/transport-moment-arrivals.webp',
    caption: 'AGP golf transfers',
    alt: 'Smartly dressed chauffeur waiting in Málaga AGP arrivals with a luggage trolley loaded with golf bags.',
    showsVan: false
  }
] as const

/** Meet & greet arrivals still — professional waiting in the hall with golf bags. */
export const MEET_AND_GREET_FEATURE_PHOTO = {
  src: '/images/transport-moment-arrivals.webp',
  caption: 'Met in arrivals',
  alt: 'Smartly dressed chauffeur waiting in Málaga AGP arrivals with a luggage trolley loaded with golf bags.'
} as const

/** Primary kerbside proof photo for the Meet & Greet band. */
export const MEET_AND_GREET_KERB_PHOTO = {
  src: '/images/customer-trips/bags-at-the-kerb.jpg',
  caption: 'Friendly Irish crew',
  alt: 'Three golfers with travel bags beside the Golf Sol van on a Costa del Sol street.'
} as const

/** Compact set for the homepage Meet & Greet feature mosaic — gallery vans only. */
export const MEET_AND_GREET_HOME_FLEET_PHOTOS = TRANSFER_FLEET_PHOTOS.filter((photo) =>
  [
    '/images/customer-trips/van-at-la-reserva.jpg',
    '/images/customer-trips/van-doors-open.jpg',
    '/images/customer-trips/van-to-buggy.jpg',
    '/images/customer-trips/sunset-bag-drop.jpg',
    '/images/customer-trips/bags-at-the-kerb.jpg',
    '/images/golfsol-fleet-sunny-costa-del-sol.webp'
  ].includes(photo.src)
)

/** Full strip for the airport transfers / transport pages. */
export const TRANSFER_FLEET_STRIP_PHOTOS = TRANSFER_FLEET_PHOTOS
