import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { Check, Plus } from 'lucide-react'
import { DismissCloseButton } from '../../../components/ui/dismiss-close-button'
import { usePersistedDismiss } from '../../../hooks/use-persisted-dismiss'
import { useEscapeDismiss } from '../../../hooks/use-escape-dismiss'
import {
  labelWithCount,
  optionsWithCounts,
  resolveCatalogDisplay
} from '../../../lib/catalog-smart-filters'
import { writeTripPins } from '../../../lib/itinerary-builder/trip-pins'
import { DISMISS_STORAGE_KEYS } from '../../../lib/persisted-dismiss'
import { HotelPhotosButton } from '../../../components/creative/hotel-photos-button'
import { buildTripQuoteHref } from '../../../lib/trip-quote-services'
import { coursesSpain, type GeCourse } from '../data/courses'
import { hotelsSpain, type GeHotel } from '../data/hotels'
import { GeButton } from './ge-button'

type HotelLevel = 'value' | 'classic' | 'premium'

function hotelLevelFromStars(stars: GeHotel['stars']): HotelLevel {
  if (stars <= 3) return 'value'
  if (stars >= 5) return 'premium'
  return 'classic'
}

function hotelLevelLabel(level: HotelLevel) {
  if (level === 'value') return 'Value'
  if (level === 'premium') return 'Premium'
  return 'Classic'
}

function courseMatchesHotelArea(course: GeCourse, hotelArea: string): boolean {
  const c = course.area.toLowerCase()
  const h = hotelArea.toLowerCase()
  if (c.includes(h) || h.includes(c.split('·')[0]?.trim() ?? '')) return true
  if (h.includes('fuengirola') || h.includes('torremolinos') || h.includes('benalmadena')) {
    return (
      c.includes('mijas') ||
      c.includes('marbella') ||
      c.includes('benahavís') ||
      c.includes('benahavis') ||
      c.includes('sotogrande') ||
      c.includes('casares')
    )
  }
  return false
}

const AREA_FILTERS = [
  { id: 'all', label: 'All areas' },
  { id: 'fuengirola', label: 'Fuengirola' },
  { id: 'torremolinos', label: 'Torremolinos' },
  { id: 'benalmadena', label: 'Benalmádena' },
  { id: 'marbella', label: 'Marbella' }
] as const

/** Coast corridor order for nearest-area fallback. */
const AREA_ORDER = ['torremolinos', 'benalmadena', 'fuengirola', 'marbella'] as const

const LEVEL_FILTERS = [
  { id: 'all', label: 'Any level' },
  { id: 'value', label: 'Value' },
  { id: 'classic', label: 'Classic' },
  { id: 'premium', label: 'Premium' }
] as const

const LEVEL_ORDER = ['value', 'classic', 'premium'] as const

type AreaId = (typeof AREA_FILTERS)[number]['id']
type LevelId = (typeof LEVEL_FILTERS)[number]['id']

function hotelMatchesArea(hotel: GeHotel, areaId: string) {
  if (areaId === 'all') return true
  return hotel.area.toLowerCase().includes(areaId)
}

function hotelMatchesLevel(hotel: GeHotel, levelId: string) {
  if (levelId === 'all') return true
  return hotelLevelFromStars(hotel.stars) === levelId
}

function oneLineNote(hotel: GeHotel) {
  const raw = hotel.tagline.trim()
  return raw.length > 110 ? `${raw.slice(0, 107)}…` : raw
}

/**
 * Find-your-hotel chooser — mirrors the golf courses flow into /quote.
 */
export function FindYourHotel() {
  const { dismissed: stickyDismissed, dismiss: dismissSticky, ready: stickyReady } = usePersistedDismiss(
    DISMISS_STORAGE_KEYS.stickyHotelQuoteBar,
    'session'
  )
  useEscapeDismiss(dismissSticky, stickyReady && !stickyDismissed)
  const [area, setArea] = useState<AreaId>('all')
  const [level, setLevel] = useState<LevelId>('all')
  const [nearCourse, setNearCourse] = useState('')
  const [filterNote, setFilterNote] = useState<string | null>(null)
  const [selectedHotels, setSelectedHotels] = useState<string[]>([])
  const [selectedCourses, setSelectedCourses] = useState<string[]>([])
  const [addTransfers, setAddTransfers] = useState(false)
  const [expandedName, setExpandedName] = useState<string | null>(null)

  const matchesNearCourse = (hotel: GeHotel) => {
    if (!nearCourse) return true
    const course = coursesSpain.find((c) => c.name === nearCourse)
    if (!course) return true
    return courseMatchesHotelArea(course, hotel.area)
  }

  const areaOptions = useMemo(
    () =>
      optionsWithCounts(
        AREA_FILTERS,
        hotelsSpain,
        (hotel, id) => hotelMatchesArea(hotel, id),
        (hotel) => hotelMatchesLevel(hotel, level) && matchesNearCourse(hotel)
      ).filter((opt) => opt.id === 'all' || !opt.empty),
    [level, nearCourse]
  )

  const levelOptions = useMemo(
    () =>
      optionsWithCounts(
        LEVEL_FILTERS,
        hotelsSpain,
        (hotel, id) => hotelMatchesLevel(hotel, id),
        (hotel) => hotelMatchesArea(hotel, area) && matchesNearCourse(hotel)
      ).filter((opt) => opt.id === 'all' || !opt.empty),
    [area, nearCourse]
  )

  const exactFiltered = useMemo(() => {
    return hotelsSpain.filter((hotel) => {
      if (!hotelMatchesArea(hotel, area)) return false
      if (!hotelMatchesLevel(hotel, level)) return false
      if (!matchesNearCourse(hotel)) return false
      return true
    })
  }, [area, level, nearCourse])

  const display = useMemo(
    () =>
      resolveCatalogDisplay({
        items: hotelsSpain,
        exact: exactFiltered,
        areaOrder: AREA_ORDER,
        levelOrder: LEVEL_ORDER,
        area,
        level,
        matchesArea: hotelMatchesArea,
        matchesLevel: hotelMatchesLevel,
        matchesExtra: nearCourse ? matchesNearCourse : undefined,
        entityPlural: 'hotels'
      }),
    [exactFiltered, area, level, nearCourse]
  )

  const onAreaChange = (next: AreaId) => {
    setArea(next)
    const levelStillValid =
      next === 'all' ||
      level === 'all' ||
      hotelsSpain.some((h) => hotelMatchesArea(h, next) && hotelMatchesLevel(h, level) && matchesNearCourse(h))
    if (!levelStillValid) {
      setLevel('all')
      setFilterNote('No hotels at that level in this area — showing any level.')
    } else {
      setFilterNote(null)
    }
  }

  const onLevelChange = (next: LevelId) => {
    setLevel(next)
    const areaStillValid =
      next === 'all' ||
      area === 'all' ||
      hotelsSpain.some((h) => hotelMatchesArea(h, area) && hotelMatchesLevel(h, next) && matchesNearCourse(h))
    if (!areaStillValid) {
      setArea('all')
      setFilterNote('No hotels in that area at this level — showing all areas.')
    } else {
      setFilterNote(null)
    }
  }

  const toggleHotel = (name: string) => {
    setSelectedHotels((prev) => (prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]))
  }

  const toggleCourse = (name: string) => {
    setSelectedCourses((prev) => (prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]))
  }

  useEffect(() => {
    writeTripPins({
      courses: selectedCourses,
      hotels: selectedHotels
    })
  }, [selectedCourses, selectedHotels])

  const quoteHref = useMemo(
    () =>
      buildTripQuoteHref({
        from: 'hotels',
        hotels: selectedHotels,
        hotel: selectedHotels[0] ?? null,
        courses: selectedCourses,
        transfers: addTransfers,
        accommodation: true,
        golf: selectedCourses.length > 0
      }),
    [selectedHotels, selectedCourses, addTransfers]
  )

  const planHref = useMemo(() => {
    const params = new URLSearchParams()
    if (selectedCourses.length) params.set('courses', selectedCourses.join('|'))
    if (selectedHotels.length) params.set('hotels', selectedHotels.join('|'))
    if (selectedHotels[0]) params.set('hotel', selectedHotels[0])
    const qs = params.toString()
    return qs ? `/plan-your-trip?${qs}` : '/plan-your-trip'
  }, [selectedCourses, selectedHotels])

  // Keep select values aligned with visible options (e.g. after near-course changes).
  useEffect(() => {
    if (!areaOptions.some((o) => o.id === area)) {
      setArea('all')
    }
  }, [area, areaOptions])

  useEffect(() => {
    if (!levelOptions.some((o) => o.id === level)) {
      setLevel('all')
    }
  }, [level, levelOptions])

  const softNote = filterNote ?? (display.mode !== 'exact' ? display.note : null)

  return (
    <section id="hotel-list" className="mx-auto max-w-[920px] px-5 pb-16 pt-10 sm:px-8 sm:pb-20 sm:pt-12">
      <div className="max-w-2xl">
        <p className="font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.14em] text-gs-green">Find your hotel</p>
        <h2 className="mt-2 font-ge text-[1.65rem] font-extrabold tracking-[-0.02em] text-gs-dark sm:text-[1.9rem]">
          Costa del Sol stays
        </h2>
        <p className="mt-2 font-ge text-[1.02rem] leading-7 text-ge-gray600">
          Filter by area and level. Add a hotel (and nearby courses) — then build your quote.
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <label className="block min-w-[10rem] flex-1">
          <span className="mb-1 block font-ge text-[0.7rem] font-extrabold uppercase tracking-[0.12em] text-ge-gray500">
            Area
          </span>
          <select
            className="min-h-12 w-full rounded-xl border border-chrome-300 bg-white px-3 font-ge text-base text-gs-dark"
            value={area}
            onChange={(e) => onAreaChange(e.target.value as AreaId)}
          >
            {areaOptions.map((f) => (
              <option key={f.id} value={f.id}>
                {labelWithCount(f.label, f.count)}
              </option>
            ))}
          </select>
        </label>
        <label className="block min-w-[10rem] flex-1">
          <span className="mb-1 block font-ge text-[0.7rem] font-extrabold uppercase tracking-[0.12em] text-ge-gray500">
            Level
          </span>
          <select
            className="min-h-12 w-full rounded-xl border border-chrome-300 bg-white px-3 font-ge text-base text-gs-dark"
            value={level}
            onChange={(e) => onLevelChange(e.target.value as LevelId)}
          >
            {levelOptions.map((f) => (
              <option key={f.id} value={f.id}>
                {labelWithCount(f.label, f.count)}
              </option>
            ))}
          </select>
        </label>
        <label className="block min-w-[12rem] flex-[1.2]">
          <span className="mb-1 block font-ge text-[0.7rem] font-extrabold uppercase tracking-[0.12em] text-ge-gray500">
            Near a course
          </span>
          <select
            className="min-h-12 w-full rounded-xl border border-chrome-300 bg-white px-3 font-ge text-base text-gs-dark"
            value={nearCourse}
            onChange={(e) => {
              const nextCourse = e.target.value
              setNearCourse(nextCourse)
              const stillOk = (h: GeHotel) => {
                if (!hotelMatchesArea(h, area) || !hotelMatchesLevel(h, level)) return false
                if (!nextCourse) return true
                const course = coursesSpain.find((c) => c.name === nextCourse)
                return !course || courseMatchesHotelArea(course, h.area)
              }
              if (!hotelsSpain.some(stillOk)) {
                if (level !== 'all') {
                  setLevel('all')
                  setFilterNote('No hotels for that course pin at this level — showing any level.')
                } else if (area !== 'all') {
                  setArea('all')
                  setFilterNote('No hotels for that course pin in this area — showing all areas.')
                } else {
                  setFilterNote(null)
                }
              } else {
                setFilterNote(null)
              }
            }}
          >
            <option value="">Any course</option>
            {coursesSpain.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name} · {c.area}
              </option>
            ))}
          </select>
        </label>
      </div>

      {softNote ? (
        <p className="mt-3 font-ge text-sm text-ge-gray500" role="status">
          {softNote}
        </p>
      ) : null}

      {display.heading ? (
        <h3 className="mt-8 font-ge text-[1.05rem] font-extrabold tracking-[-0.01em] text-gs-dark">{display.heading}</h3>
      ) : null}

      <ul className={`gsol-fly-scope space-y-3 ${display.heading ? 'mt-4' : 'mt-8'}`}>
        {display.items.map((hotel, index) => {
          const selected = selectedHotels.includes(hotel.name)
          const open = expandedName === hotel.name
          const hotelLevel = hotelLevelFromStars(hotel.stars)
          const nearbyCourses = coursesSpain.filter((c) => courseMatchesHotelArea(c, hotel.area)).slice(0, 4)
          const eager = index < 2
          const flySide = index % 2 === 0 ? 'gsol-fly-from-left' : 'gsol-fly-from-right'
          return (
            <li
              key={hotel.name}
              className={`gsol-fly ${flySide} overflow-hidden rounded-2xl border border-chrome-200 bg-white`}
            >
              <div className="flex flex-col sm:flex-row">
                <img
                  src={hotel.image}
                  alt=""
                  className="h-36 w-full object-cover sm:h-auto sm:w-40 sm:shrink-0"
                  width={320}
                  height={200}
                  loading={eager ? 'eager' : 'lazy'}
                  fetchPriority={eager ? 'high' : 'auto'}
                  decoding={eager ? 'sync' : 'async'}
                />
                <div className="flex flex-1 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-ge text-[1.05rem] font-extrabold text-gs-dark">{hotel.name}</p>
                    <p className="mt-0.5 font-ge text-sm text-ge-gray600">
                      {hotel.area} · {hotelLevelLabel(hotelLevel)} · {hotel.stars}★
                    </p>
                    <p className="mt-1.5 font-ge text-sm leading-6 text-ge-gray500">{oneLineNote(hotel)}</p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-2 sm:items-end">
                    <button
                      type="button"
                      onClick={() => toggleHotel(hotel.name)}
                      className={
                        selected
                          ? 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-gs-dark px-4 font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.12em] text-white'
                          : 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-gs-green bg-white px-4 font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.12em] text-gs-green'
                      }
                    >
                      {selected ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Plus className="h-3.5 w-3.5" aria-hidden />}
                      {selected ? 'On my trip' : 'Add to my trip'}
                    </button>
                    <button
                      type="button"
                      className="font-ge text-[0.72rem] font-bold uppercase tracking-[0.1em] text-brand-700"
                      onClick={() => setExpandedName(open ? null : hotel.name)}
                    >
                      {open ? 'Hide courses' : 'Nearby courses'}
                    </button>
                    <HotelPhotosButton hotelName={hotel.name} />
                  </div>
                </div>
              </div>
              {open ? (
                <div className="border-t border-chrome-100 bg-cream/60 px-4 py-3">
                  <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.12em] text-ge-gray500">
                    Nearby courses (existing list)
                  </p>
                  {nearbyCourses.length === 0 ? (
                    <p className="mt-2 font-ge text-sm text-ge-gray600">No course matches in our current list for this area.</p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {nearbyCourses.map((course) => {
                        const picked = selectedCourses.includes(course.name)
                        return (
                          <li key={course.name} className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-ge text-sm font-bold text-gs-dark">{course.name}</p>
                              <p className="font-ge text-xs text-ge-gray600">
                                {course.area} · {course.badge}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleCourse(course.name)}
                              className={
                                picked
                                  ? 'shrink-0 rounded-full bg-gs-dark px-3 py-1.5 font-ge text-[0.65rem] font-extrabold uppercase tracking-[0.1em] text-white'
                                  : 'shrink-0 rounded-full border border-chrome-300 px-3 py-1.5 font-ge text-[0.65rem] font-extrabold uppercase tracking-[0.1em] text-gs-dark'
                              }
                            >
                              {picked ? 'Selected' : 'Select'}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                  <label className="mt-3 flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 rounded border-chrome-300 text-gs-green"
                      checked={addTransfers}
                      onChange={(e) => setAddTransfers(e.target.checked)}
                    />
                    <span className="font-ge text-sm text-gs-dark">Add airport & hotel transfers</span>
                  </label>
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>

      {stickyReady && !stickyDismissed ? (
        <div className="relative sticky bottom-3 z-20 mt-8 rounded-2xl border border-gs-dark/15 bg-white/95 p-4 pr-14 shadow-[0_12px_40px_rgba(6,32,22,0.14)] backdrop-blur-sm">
          <div className="absolute right-2 top-2">
            <DismissCloseButton onClick={dismissSticky} tone="light" />
          </div>
          <p className="font-ge text-sm text-ge-gray600">
            {selectedHotels.length === 0
              ? 'Add a hotel to build a quote.'
              : `${selectedHotels.length} hotel${selectedHotels.length === 1 ? '' : 's'}${
                  selectedCourses.length
                    ? ` · ${selectedCourses.length} course${selectedCourses.length === 1 ? '' : 's'}`
                    : ''
                }${addTransfers ? ' · transfers' : ''}`}
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <GeButton
              href={selectedHotels.length ? planHref : undefined}
              variant="gs-green"
              size="lg"
              className="w-full sm:w-auto"
              disabled={selectedHotels.length === 0}
              onClick={
                selectedHotels.length
                  ? undefined
                  : (e: MouseEvent) => {
                      e.preventDefault()
                    }
              }
            >
              Plan this trip
            </GeButton>
            <GeButton
              href={selectedHotels.length ? quoteHref : undefined}
              variant="outline-gs-green"
              size="lg"
              className="w-full sm:w-auto"
              disabled={selectedHotels.length === 0}
              onClick={
                selectedHotels.length
                  ? undefined
                  : (e: MouseEvent) => {
                      e.preventDefault()
                    }
              }
            >
              Quick quote
            </GeButton>
          </div>
        </div>
      ) : (
        <div className="mt-8 flex flex-col gap-2 sm:flex-row">
          <GeButton
            href={selectedHotels.length ? planHref : undefined}
            variant="gs-green"
            size="lg"
            className="w-full sm:w-auto"
            disabled={selectedHotels.length === 0}
            onClick={
              selectedHotels.length
                ? undefined
                : (e: MouseEvent) => {
                    e.preventDefault()
                  }
            }
          >
            Plan this trip
          </GeButton>
          <GeButton
            href={selectedHotels.length ? quoteHref : undefined}
            variant="outline-gs-green"
            size="lg"
            className="w-full sm:w-auto"
            disabled={selectedHotels.length === 0}
            onClick={
              selectedHotels.length
                ? undefined
                : (e: MouseEvent) => {
                    e.preventDefault()
                  }
            }
          >
            Quick quote
          </GeButton>
        </div>
      )}
    </section>
  )
}
