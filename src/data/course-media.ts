/**
 * Optional media for course detail pages.
 * `videoUrl` stays empty until the client supplies official club flyover videos.
 * `images` only reference assets already in `public/` — no invented photography.
 */

export interface CourseMedia {
  /** YouTube or Vimeo URL — empty hides the embed entirely. */
  readonly videoUrl: string
  /** Gallery images already hosted in the repo. */
  readonly images: readonly string[]
}

const fairway = '/images/customer-trips/evening-range.jpg'
const valley = '/images/courses/marbella-golf-valley-corridor.webp'
const sotogrande = '/images/courses/sotogrande-golf-corridor.webp'
const mijas = '/images/courses/mijas-fuengirola-golf-corridor.webp'
const estepona = '/images/destinations/estepona-golf-holiday-costa-del-sol.webp'
const group = '/images/customer-trips/la-reserva-group.jpg'
const twilight = '/images/customer-trips/sunset-bag-drop.jpg'
const clubHire = '/images/customer-trips/van-to-buggy.jpg'
const gates = '/images/customer-trips/la-reserva-gates.jpg'

function media(primary: string, extras: readonly string[] = []): CourseMedia {
  const images = [primary, ...extras.filter((src) => src !== primary)]
  return { videoUrl: '', images }
}

/**
 * Keyed by course detail path (SEO Ireland course pages that exist in the repo).
 * videoUrl intentionally empty for every entry.
 */
export const COURSE_MEDIA_BY_PATH: Readonly<Record<string, CourseMedia>> = {
  '/golf-courses/valderrama': media(sotogrande, [fairway, group]),
  '/golf-courses/finca-cortesin': media(estepona, [twilight, fairway]),
  '/golf-courses/la-reserva-club': media(gates, [sotogrande, group]),
  '/golf-courses/la-cala-campo-america': media(mijas, [fairway, clubHire]),
  '/golf-courses/la-cala-campo-asia': media(mijas, [fairway]),
  '/golf-courses/la-cala-campo-europa': media(mijas, [group]),
  '/golf-courses/santana': media(mijas, [fairway]),
  '/golf-courses/cabopino': media(valley, [fairway]),
  '/golf-courses/el-chaparral': media(mijas, [group]),
  '/golf-courses/mijas-golf': media(mijas, [fairway, clubHire]),
  '/golf-courses/la-quinta': media(valley, [clubHire, fairway]),
  '/golf-courses/los-naranjos': media(valley, [group, fairway]),
  '/golf-courses/aloha': media(valley, [fairway]),
  '/golf-courses/las-brisas': media(valley, [fairway, group]),
  '/golf-courses/guadalmina': media(valley, [fairway]),
  '/golf-courses/dona-julia': media(estepona, [fairway]),
  '/golf-courses/valle-romano': media(estepona, [fairway, group]),
  '/golf-courses/alcaidesa': media(sotogrande, [fairway]),
  '/golf-courses/lauro': media(mijas, [fairway]),
  '/golf-courses/los-arqueros': media(valley, [fairway]),
  '/golf-courses/atalaya': media(estepona, [fairway]),
  '/golf-courses/rio-real': media(valley, [fairway])
}

export function getCourseMedia(path: string): CourseMedia | null {
  return COURSE_MEDIA_BY_PATH[path] ?? null
}
