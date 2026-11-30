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
    src: '/images/customer-trips/bags-at-the-kerb.webp',
    caption: 'Bags at the kerb',
    alt: 'Three golfers with travel covers beside the Golf Sol van on a Costa del Sol street.',
    showsVan: true
  },
  {
    src: '/images/customer-trips/la-reserva-group.webp',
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

/**
 * Meet & greet feature photo (transport page lead).
 * Prefer real Golf Sol customer-trip / gallery vans — never a third-party-logo van,
 * and never the same frame already shown in the adjacent mosaic.
 */
export const MEET_AND_GREET_FEATURE_PHOTO = {
  src: '/images/customer-trips/bags-at-the-kerb.webp',
  caption: 'Bags at the kerb',
  alt: 'Three Irish golfers with travel covers and bags beside the Golf Sol Ireland transfer van after a Costa del Sol drop-off.',
  /** Favour faces + bags on narrow crops. */
  objectPosition: '50% 38%'
} as const

/** Primary kerbside proof photo for the homepage Meet & Greet band. */
export const MEET_AND_GREET_KERB_PHOTO = {
  src: '/images/customer-trips/bags-at-the-kerb.webp',
  caption: 'Friendly Irish crew',
  alt: 'Three golfers with travel bags beside the Golf Sol van on a Costa del Sol street.',
  objectPosition: '50% 38%'
} as const

/**
 * Compact mosaic under the Meet & Greet feature —
 * gallery vans only; never repeat the feature frame (bags-at-the-kerb).
 */
export const MEET_AND_GREET_HOME_FLEET_PHOTOS = TRANSFER_FLEET_PHOTOS.filter((photo) =>
  [
    '/images/customer-trips/van-at-la-reserva.jpg',
    '/images/customer-trips/van-doors-open.jpg',
    '/images/customer-trips/van-to-buggy.jpg',
    '/images/customer-trips/sunset-bag-drop.jpg',
    '/images/customer-trips/la-reserva-group.webp',
    '/images/golfsol-fleet-sunny-costa-del-sol.webp'
  ].includes(photo.src)
)

/**
 * Full strip for the airport transfers / transport pages.
 * Exclude the Meet & Greet feature frame so it is not repeated in the next band.
 */
export const TRANSFER_FLEET_STRIP_PHOTOS = TRANSFER_FLEET_PHOTOS.filter(
  (photo) => photo.src !== MEET_AND_GREET_FEATURE_PHOTO.src
)
