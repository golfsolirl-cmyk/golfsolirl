import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { Building2, List, Map as MapIcon, MapPin } from 'lucide-react'
import { DismissCloseButton } from '../../../components/ui/dismiss-close-button'
import L from 'leaflet'
import type { DivIcon, Map as LeafletMap, Marker } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { COURSES, type CoastalCourse } from '../../../data/coastal-golf-data'
import { MapTapToActivate } from '../../../components/map-tap-to-activate'
import { attachLeafletScrollGuard, type LeafletScrollGuardHandle } from '../../../lib/leaflet-scroll-guard'
import {
  ensureMalagaAirportMarker,
  removeMalagaAirportMarker
} from '../../../lib/malaga-airport-map-marker'
import {
  COURSE_TIER_LABEL,
  formatApproxDriveLabel,
  MAP_PAIR_DRIVE_DISCLAIMER,
  MAP_PAIR_RADIUS_MINUTES,
  matchHotelsForCourse,
  type MatchedHotelRecommendation
} from '../../../lib/course-hotel-tier-match'
import {
  matchCoursesForHotelByDrive,
  type MatchedCourseByDrive
} from '../../../lib/map-drive-pairing'
import { buildTripQuoteHref } from '../../../lib/trip-quote-services'
import { cx } from '../../../lib/utils'
import { GOLF_COURSES_MAP_SECTION_ID } from './ge-courses-map-visibility'
import { GeButton } from './ge-button'

type MobilePane = 'list' | 'map'
type DetailTab = 'course' | 'accommodation' | 'courses'
type AreaFilter = 'all' | 'east' | 'marbella' | 'west'

const AREA_CHIPS: { id: AreaFilter; label: string }[] = [
  { id: 'all', label: 'All areas' },
  { id: 'east', label: 'East (Mijas / Benalmádena)' },
  { id: 'marbella', label: 'Marbella valley' },
  { id: 'west', label: 'West (Estepona / Sotogrande)' }
]

function courseArea(c: CoastalCourse): AreaFilter {
  if (['Benalmádena', 'Alhaurín de la Torre', 'Mijas Costa', 'Mijas'].includes(c.region)) return 'east'
  if (['Marbella East', 'Marbella', 'Nueva Andalucía'].includes(c.region)) return 'marbella'
  return 'west'
}

function shortLine(c: CoastalCourse): string {
  if (c.tier === 'luxury') return 'Flagship round — tell us when you want to play.'
  if (c.tier === 'premium') return 'Strong society pick with solid routing from Málaga.'
  return 'Solid value round on the Costa corridor.'
}

function makeCoursePin(selected: boolean): DivIcon {
  const size = selected ? 28 : 18
  return L.divIcon({
    className: 'gsol-leaflet-dot',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:linear-gradient(135deg,#0b3b2c,#136047);border:2.5px solid #fff;box-shadow:${
      selected ? '0 0 0 3px rgba(247,217,120,0.9),0 6px 16px rgba(0,0,0,0.35)' : '0 2px 8px rgba(0,0,0,0.28)'
    }"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  })
}

function makeHotelPin(selected: boolean, matched: boolean): DivIcon {
  const size = selected ? 24 : matched ? 16 : 12
  const fill = selected ? '#BA7517' : matched ? '#EF9F27' : '#c4b59a'
  const ring = selected
    ? '0 0 0 3px rgba(247,217,120,0.95),0 4px 12px rgba(0,0,0,0.3)'
    : matched
      ? '0 0 0 2px rgba(255,255,255,0.95),0 2px 8px rgba(0,0,0,0.25)'
      : '0 1px 4px rgba(0,0,0,0.2)'
  return L.divIcon({
    className: 'gsol-leaflet-dot',
    html: `<div style="width:${size}px;height:${size}px;border-radius:4px;background:${fill};border:2px solid #fff;box-shadow:${ring}"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  })
}

/** Handoff into SmartTripQuoteForm on /quote with this course preselected. */
function planTripHref(course: CoastalCourse, hotelName?: string): string {
  return buildTripQuoteHref({
    from: 'golf-map',
    courses: [course.name],
    hotels: hotelName ? [hotelName] : undefined,
    hotel: hotelName ?? undefined,
    golf: true,
    transfers: true,
    accommodation: true
  })
}

function viewCourseHref(course: CoastalCourse): string {
  const area = courseArea(course)
  if (area === 'east') return '/golf-courses/mijas-fuengirola'
  if (area === 'marbella') return '/golf-courses/marbella-golf-valley'
  return '/golf-courses/sotogrande'
}

/**
 * Lean Costa golf map: list/map toggle on mobile, split on desktop, bottom sheet for selection.
 *
 * When a course is selected, Course | Accommodation tabs recommend stay-tier
 * hotels within ~45 min drive. Selecting a hotel opens Courses within ~45 min.
 * Drive estimate: road km ≈ haversine × 1.3 at ~70 km/h.
 *
 * Important: mount ONE Leaflet host. The previous mobile/desktop split reused the same
 * MapPane element in two parents and initialized Leaflet inside a `display:none`
 * desktop pane on phones (zero-height map — production “golf map not working”).
 */
export function GeGolfMapSimple() {
  const mapRef = useRef<HTMLDivElement | null>(null)
  const mapHostRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<LeafletMap | null>(null)
  const markersRef = useRef<Record<string, Marker>>({})
  const hotelMarkersRef = useRef<Marker[]>([])
  const airportMarkerRef = useRef<Marker | null>(null)
  const scrollGuardRef = useRef<LeafletScrollGuardHandle | null>(null)

  const [area, setArea] = useState<AreaFilter>('all')
  /** Default to map so phones see Leaflet on first paint (list is opt-in). */
  const [mobilePane, setMobilePane] = useState<MobilePane>('map')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<DetailTab>('course')
  const [selectedHotelId, setSelectedHotelId] = useState<string | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [mapInteractive, setMapInteractive] = useState(false)

  const filtered = useMemo(
    () => COURSES.filter((c) => (area === 'all' ? true : courseArea(c) === area)),
    [area]
  )

  const selected = useMemo(
    () => (selectedId ? COURSES.find((c) => c.id === selectedId) ?? null : null),
    [selectedId]
  )

  const hotelMatch = useMemo(
    () => (selected ? matchHotelsForCourse(selected) : null),
    [selected]
  )

  const selectedHotel = useMemo(() => {
    if (!hotelMatch || !selectedHotelId) return null
    return hotelMatch.matches.find((m) => m.hotel.id === selectedHotelId) ?? null
  }, [hotelMatch, selectedHotelId])

  const courseMatchForHotel = useMemo(
    () => (selectedHotel ? matchCoursesForHotelByDrive(selectedHotel.hotel) : null),
    [selectedHotel]
  )

  const selectCourse = useCallback((id: string | null, opts?: { tab?: DetailTab }) => {
    setSelectedId(id)
    setDetailTab(opts?.tab ?? 'course')
    setSelectedHotelId(null)
  }, [])

  const selectHotel = useCallback((match: MatchedHotelRecommendation | null) => {
    setSelectedHotelId(match?.hotel.id ?? null)
    if (match) setDetailTab('courses')
  }, [])

  useEffect(() => {
    if (!selectedId) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (selectedHotelId) {
          setSelectedHotelId(null)
          return
        }
        selectCourse(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId, selectedHotelId, selectCourse])

  // Init Leaflet only once the host has a real size (never inside display:none).
  useEffect(() => {
    const host = mapHostRef.current
    const el = mapRef.current
    if (!host || !el) return

    let cancelled = false
    let resizeObserver: ResizeObserver | null = null

    const destroyMap = () => {
      scrollGuardRef.current?.destroy()
      scrollGuardRef.current = null
      removeMalagaAirportMarker(mapInstanceRef.current, airportMarkerRef)
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
      markersRef.current = {}
      hotelMarkersRef.current = []
      setMapReady(false)
    }

    const tryInit = () => {
      if (cancelled || mapInstanceRef.current || !mapRef.current) return
      if (mapRef.current.clientHeight < 40 || mapRef.current.clientWidth < 40) return

      const map = L.map(mapRef.current, {
        zoomControl: false,
        attributionControl: true,
        scrollWheelZoom: false,
        dragging: false,
        touchZoom: false,
        doubleClickZoom: false,
        boxZoom: false,
        keyboard: false
      }).setView([36.48, -4.95], 9)

      // Esri Light Gray — muted + allowlisted in vercel.json img-src.
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
          maxZoom: 16
        }
      ).addTo(map)

      L.control.zoom({ position: 'topright' }).addTo(map)

      scrollGuardRef.current = attachLeafletScrollGuard(map, mapRef.current, { initiallyActive: false })
      mapInstanceRef.current = map
      ensureMalagaAirportMarker(map, airportMarkerRef)
      setMapReady(true)
      window.setTimeout(() => map.invalidateSize(), 40)
    }

    tryInit()
    resizeObserver = new ResizeObserver(() => {
      tryInit()
      mapInstanceRef.current?.invalidateSize()
    })
    resizeObserver.observe(host)

    const onResize = () => mapInstanceRef.current?.invalidateSize()
    window.addEventListener('resize', onResize)

    return () => {
      cancelled = true
      window.removeEventListener('resize', onResize)
      resizeObserver?.disconnect()
      destroyMap()
    }
  }, [])

  useEffect(() => {
    if (!mapReady) return
    const t = window.setTimeout(() => {
      mapInstanceRef.current?.invalidateSize()
    }, 120)
    return () => window.clearTimeout(t)
  }, [mapReady, mobilePane, mapInteractive, detailTab])

  // Markers for filtered courses
  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map || !mapReady) return

    const keep = new Set(filtered.map((c) => c.id))
    for (const [id, marker] of Object.entries(markersRef.current)) {
      if (!keep.has(id)) {
        marker.remove()
        delete markersRef.current[id]
      }
    }

    for (const course of filtered) {
      const existing = markersRef.current[course.id]
      if (existing) {
        existing.setIcon(makeCoursePin(course.id === selectedId))
        continue
      }
      const marker = L.marker([course.lat, course.lng], {
        icon: makeCoursePin(course.id === selectedId),
        title: course.name,
        zIndexOffset: 200
      }).addTo(map)
      marker.on('click', () => selectCourse(course.id))
      markersRef.current[course.id] = marker
    }

    // Keep AGP pinned permanently (never clustered / never cleared with course filters).
    ensureMalagaAirportMarker(map, airportMarkerRef)

    if (filtered.length > 0 && !selectedId) {
      const bounds = L.latLngBounds(filtered.map((c) => [c.lat, c.lng] as [number, number]))
      map.fitBounds(bounds.pad(0.18), { animate: false, maxZoom: 11 })
    }
  }, [filtered, mapReady, selectCourse, selectedId])

  // Highlight + fly when selected course changes
  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map || !selected) return
    for (const [id, marker] of Object.entries(markersRef.current)) {
      marker.setIcon(makeCoursePin(id === selected.id))
    }
    if (detailTab === 'course') {
      map.panTo([selected.lat, selected.lng], { animate: true })
    }
  }, [selected, detailTab])

  // Hotel markers when Accommodation / Courses tabs are active
  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map || !mapReady) return

    hotelMarkersRef.current.forEach((m) => map.removeLayer(m))
    hotelMarkersRef.current = []

    const showHotels = detailTab === 'accommodation' || detailTab === 'courses'
    if (!selected || !showHotels || !hotelMatch) return

    const points: [number, number][] = [[selected.lat, selected.lng]]

    for (const match of hotelMatch.matches) {
      const isSel = match.hotel.id === selectedHotelId
      const marker = L.marker([match.hotel.lat, match.hotel.lng], {
        icon: makeHotelPin(isSel, true),
        title: match.hotel.name,
        zIndexOffset: isSel ? 500 : 120
      }).addTo(map)
      marker.on('click', () => {
        setSelectedHotelId((prev) => {
          if (prev === match.hotel.id) {
            setDetailTab('accommodation')
            return null
          }
          setDetailTab('courses')
          return match.hotel.id
        })
      })
      hotelMarkersRef.current.push(marker)
      points.push([match.hotel.lat, match.hotel.lng])
    }

    if (detailTab === 'courses' && courseMatchForHotel) {
      for (const m of courseMatchForHotel.matches) {
        points.push([m.course.lat, m.course.lng])
        const courseMarker = markersRef.current[m.course.id]
        if (courseMarker) courseMarker.setIcon(makeCoursePin(m.course.id === selectedId))
      }
    }

    if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points).pad(0.22), { animate: true, maxZoom: 12 })
    }
  }, [selected, detailTab, hotelMatch, selectedHotelId, selectedId, courseMatchForHotel, mapReady])

  // When mobile switches to the map tab, force a Leaflet reflow.
  useEffect(() => {
    if (mobilePane !== 'map') return
    const t = window.setTimeout(() => mapInstanceRef.current?.invalidateSize(), 80)
    return () => window.clearTimeout(t)
  }, [mobilePane])

  return (
    <section
      id={GOLF_COURSES_MAP_SECTION_ID}
      className="border-t border-slate-100 bg-slate-50"
      aria-label="Costa del Sol golf map"
    >
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {/*
          Animate on mount — do NOT use whileInView with amount:0.2.
          On mobile the list pane made this section ~6–7k px tall, so 20% of the
          element could never fit the viewport and opacity stayed 0 forever
          (blank white page on production /golf-map).
        */}
        <m.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="space-y-4"
        >
          <div>
            <h2 className="font-ge text-2xl font-extrabold text-gs-dark sm:text-3xl">Find a course</h2>
            <p className="mt-1 max-w-xl text-sm text-slate-600 sm:text-base">
              Pick a course for stay-tier hotels within ~{MAP_PAIR_RADIUS_MINUTES} min, or a hotel for nearby
              courses — approximate drive times, no public prices.
            </p>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {AREA_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setArea(chip.id)}
                className={cx(
                  'shrink-0 rounded-full px-3.5 py-2 font-ge text-sm font-semibold transition',
                  area === chip.id
                    ? 'bg-gs-dark text-white'
                    : 'bg-white text-gs-dark ring-1 ring-slate-200 hover:bg-slate-50'
                )}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div className="flex rounded-xl bg-slate-100 p-1 lg:hidden" role="tablist" aria-label="List or map">
            {(
              [
                { id: 'list' as const, label: 'List', Icon: List },
                { id: 'map' as const, label: 'Map', Icon: MapIcon }
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mobilePane === id}
                onClick={() => setMobilePane(id)}
                className={cx(
                  'flex flex-1 items-center justify-center gap-2 rounded-lg py-3 font-ge text-sm font-bold transition',
                  mobilePane === id ? 'bg-white text-gs-dark shadow-sm' : 'text-slate-500'
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </button>
            ))}
          </div>

          {/* Single list + single map host (CSS show/hide). Never duplicate MapPane. */}
          <div className="lg:grid lg:grid-cols-[minmax(280px,380px)_1fr] lg:items-stretch lg:gap-5">
            <div className={cx(mobilePane === 'list' ? 'block' : 'hidden', 'lg:block')}>
              <div className="max-h-[min(62vh,520px)] space-y-3 overflow-y-auto overscroll-contain lg:max-h-[min(70vh,640px)] lg:pr-1">
                {selected && detailTab === 'accommodation' && hotelMatch ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-ge text-sm font-semibold text-slate-500">
                        Near {selected.name}
                      </p>
                      <button
                        type="button"
                        className="font-ge text-xs font-bold text-gs-green underline-offset-2 hover:underline"
                        onClick={() => setDetailTab('course')}
                      >
                        Back to course
                      </button>
                    </div>
                    <AccommodationHotelList
                      course={selected}
                      result={hotelMatch}
                      selectedHotelId={selectedHotelId}
                      onSelectHotel={selectHotel}
                    />
                  </>
                ) : (
                  <>
                    <p className="font-ge text-sm font-semibold text-slate-500">
                      {filtered.length} course{filtered.length === 1 ? '' : 's'}
                    </p>
                    {filtered.map((course) => {
                      const active = course.id === selectedId
                      return (
                        <article
                          key={course.id}
                          id={`golf-map-course-${course.id}`}
                          className={cx(
                            'rounded-2xl bg-white p-4 shadow-sm ring-1 transition',
                            active ? 'ring-2 ring-gs-green' : 'ring-slate-200 hover:ring-slate-300'
                          )}
                        >
                          <button
                            type="button"
                            className="w-full min-h-[44px] text-left"
                            onClick={() => selectCourse(course.id)}
                            aria-expanded={active}
                          >
                            <p className="font-ge text-lg font-extrabold text-gs-dark">{course.name}</p>
                            <p className="mt-0.5 flex items-center gap-1 text-sm text-slate-500">
                              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                              {course.region}
                              <span className="text-slate-400">·</span>
                              {COURSE_TIER_LABEL[course.tier]}
                            </p>
                            <p className="mt-2 text-sm leading-snug text-slate-600">{shortLine(course)}</p>
                            <p className="mt-2 font-ge text-xs font-bold uppercase tracking-wider text-gs-green">
                              Tap to plan a trip →
                            </p>
                          </button>
                          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                            <GeButton
                              href={planTripHref(course)}
                              variant="gs-green"
                              size="md"
                              className="min-h-12 w-full flex-1 !normal-case !tracking-normal"
                            >
                              Plan a trip here
                            </GeButton>
                            <button
                              type="button"
                              onClick={() => {
                                selectCourse(course.id, { tab: 'accommodation' })
                                setMobilePane('map')
                              }}
                              className="inline-flex min-h-12 w-full flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-4 font-ge text-sm font-bold text-gs-dark ring-1 ring-slate-200 transition hover:bg-slate-50"
                            >
                              <Building2 className="h-4 w-4" aria-hidden />
                              Accommodation
                            </button>
                          </div>
                        </article>
                      )
                    })}
                  </>
                )}
              </div>
            </div>

            <div
              ref={mapHostRef}
              className={cx(
                // Keep a real box size whenever the map is the active mobile pane (default)
                // or on desktop — never init Leaflet inside display:none.
                'h-[min(62vh,520px)] min-h-[min(62vh,520px)] lg:h-auto lg:min-h-[520px]',
                mobilePane === 'map' ? 'block' : 'hidden',
                'lg:block'
              )}
              data-golf-map-host="true"
            >
              <MapTapToActivate
                className="h-full w-full rounded-2xl ring-1 ring-slate-200"
                label="Tap to use the map · two-finger to pan"
                active={mapInteractive}
                onActivate={() => {
                  setMapInteractive(true)
                  scrollGuardRef.current?.activate()
                }}
              >
                <div
                  ref={mapRef}
                  className="h-full w-full min-h-[min(62vh,520px)] bg-[#e8ece7] lg:min-h-[520px]"
                  role="img"
                  aria-label="Costa del Sol golf courses map"
                />
              </MapTapToActivate>
              {selected && detailTab === 'accommodation' ? (
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-ge text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0b3b2c]" aria-hidden /> Selected course
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded bg-[#EF9F27]" aria-hidden /> Matched hotels
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        </m.div>
      </div>

      <AnimatePresence>
        {selected ? (
          <m.div
            key={selected.id}
            role="dialog"
            aria-label={selected.name}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            className="fixed inset-x-0 bottom-0 z-[90] mx-auto max-w-lg px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:left-auto lg:right-6 lg:max-w-md"
          >
            <div className="max-h-[min(70vh,560px)] overflow-y-auto overscroll-contain rounded-t-2xl bg-white p-5 shadow-2xl ring-1 ring-slate-200 lg:rounded-2xl">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 lg:hidden" aria-hidden />
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-ge text-xl font-extrabold text-gs-dark">{selected.name}</p>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {selected.region} · {COURSE_TIER_LABEL[selected.tier]}
                  </p>
                </div>
                <DismissCloseButton onClick={() => selectCourse(null)} tone="light" />
              </div>

              <div className="mb-4 flex rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Course, accommodation, or nearby courses">
                {(
                  [
                    { id: 'course' as const, label: 'Course' },
                    { id: 'accommodation' as const, label: 'Accommodation' },
                    ...(selectedHotel
                      ? ([{ id: 'courses' as const, label: 'Courses' }] as const)
                      : [])
                  ] as const
                ).map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={detailTab === id}
                    onClick={() => {
                      setDetailTab(id)
                      if (id === 'accommodation' || id === 'courses') setMobilePane('map')
                      if (id === 'course') setSelectedHotelId(null)
                    }}
                    className={cx(
                      'flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2.5 font-ge text-sm font-bold transition',
                      detailTab === id ? 'bg-white text-gs-dark shadow-sm' : 'text-slate-500'
                    )}
                  >
                    {id === 'accommodation' ? <Building2 className="h-3.5 w-3.5" aria-hidden /> : null}
                    {label}
                  </button>
                ))}
              </div>

              {detailTab === 'course' ? (
                <>
                  <p className="text-sm text-slate-600">{shortLine(selected)}</p>
                  <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-900 ring-1 ring-emerald-100">
                    Next: open the trip builder — or Accommodation for stay-tier hotels within about{' '}
                    {MAP_PAIR_RADIUS_MINUTES} minutes.
                  </p>
                  <div className="mt-4 flex flex-col gap-2">
                    <GeButton
                      href={planTripHref(selected)}
                      variant="gs-green"
                      size="lg"
                      className="min-h-14 w-full !normal-case !tracking-normal"
                    >
                      Plan a trip here
                    </GeButton>
                    <GeButton
                      href={viewCourseHref(selected)}
                      variant="outline-gs-green"
                      size="md"
                      className="min-h-12 w-full !normal-case !tracking-normal"
                    >
                      View course
                    </GeButton>
                  </div>
                </>
              ) : detailTab === 'courses' && selectedHotel && courseMatchForHotel ? (
                <div className="space-y-3">
                  <p className="font-ge text-xs text-slate-600">
                    Courses near <span className="font-semibold text-gs-dark">{selectedHotel.hotel.name}</span>
                    {courseMatchForHotel.usedNearestFallback
                      ? ` — none within ~${MAP_PAIR_RADIUS_MINUTES} min; nearest 3`
                      : ` within ~${MAP_PAIR_RADIUS_MINUTES} min`}
                    . {MAP_PAIR_DRIVE_DISCLAIMER}
                  </p>
                  <HotelCoursesList
                    matches={courseMatchForHotel.matches}
                    activeCourseId={selectedId}
                    onSelectCourse={(courseId) => selectCourse(courseId, { tab: 'course' })}
                  />
                  <GeButton
                    href={planTripHref(selected, selectedHotel.hotel.name)}
                    variant="gs-green"
                    size="md"
                    className="min-h-12 w-full !normal-case !tracking-normal"
                  >
                    Add hotel to my trip
                  </GeButton>
                </div>
              ) : hotelMatch ? (
                <div className="space-y-3">
                  <AccommodationHotelList
                    course={selected}
                    result={hotelMatch}
                    selectedHotelId={selectedHotelId}
                    onSelectHotel={selectHotel}
                    compact
                  />
                  {selectedHotel ? (
                    <div className="rounded-xl bg-amber-50 px-3 py-3 ring-1 ring-amber-100">
                      <p className="font-ge text-sm font-extrabold text-gs-dark">{selectedHotel.hotel.name}</p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {selectedHotel.stars}★ · {selectedHotel.tierLabel}
                        {selectedHotel.matchKind === 'adjacent' ? ' · adjacent tier' : ''} ·{' '}
                        {formatApproxDriveLabel(selectedHotel.drive)}
                        {selectedHotel.scope === 'nearest_fallback' ? ' · beyond usual drive' : ''}
                      </p>
                      <div className="mt-3 flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailTab('courses')}
                          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-white px-4 font-ge text-sm font-bold text-gs-dark ring-1 ring-slate-200"
                        >
                          View nearby courses
                        </button>
                        <GeButton
                          href={planTripHref(selected, selectedHotel.hotel.name)}
                          variant="gs-green"
                          size="md"
                          className="min-h-12 w-full !normal-case !tracking-normal"
                        >
                          Add to my trip
                        </GeButton>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </m.div>
        ) : null}
      </AnimatePresence>
    </section>
  )
}

function AccommodationHotelList({
  course,
  result,
  selectedHotelId,
  onSelectHotel,
  compact = false
}: {
  readonly course: CoastalCourse
  readonly result: NonNullable<ReturnType<typeof matchHotelsForCourse>>
  readonly selectedHotelId: string | null
  readonly onSelectHotel: (match: MatchedHotelRecommendation | null) => void
  readonly compact?: boolean
}) {
  return (
    <div className="space-y-2">
      <p className={cx('font-ge text-slate-600', compact ? 'text-xs' : 'text-sm')}>
        Matching <span className="font-semibold text-gs-dark">{COURSE_TIER_LABEL[course.tier]}</span> stay
        ({result.targetStars}★)
        {result.usedNearestFallback ? (
          <span className="text-amber-800">
            {' '}
            — none within ~{MAP_PAIR_RADIUS_MINUTES} min; nearest 3
          </span>
        ) : result.usedAdjacentTier ? (
          <span className="text-amber-800"> — no exact tier in range; adjacent tiers</span>
        ) : (
          <> within ~{MAP_PAIR_RADIUS_MINUTES} min</>
        )}
        . Approx. drive · nearest first.
      </p>
      {result.matches.length === 0 ? (
        <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-sm text-slate-600">
          No mapped hotels in this or an adjacent stay tier yet.
        </p>
      ) : (
        <ul className="m-0 list-none space-y-2 p-0">
          {result.matches.map((match) => {
            const active = match.hotel.id === selectedHotelId
            return (
              <li key={match.hotel.id}>
                <button
                  type="button"
                  onClick={() => onSelectHotel(active ? null : match)}
                  aria-pressed={active}
                  className={cx(
                    'flex w-full min-h-11 items-center justify-between gap-3 rounded-xl px-3 py-3 text-left ring-1 transition',
                    active
                      ? 'bg-amber-50 ring-2 ring-amber-400'
                      : 'bg-white ring-slate-200 hover:ring-slate-300'
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-ge text-sm font-extrabold text-gs-dark">
                      {match.hotel.name}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {match.stars}★ · {match.tierLabel}
                      {match.matchKind === 'adjacent' ? (
                        <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-900">
                          Adjacent tier
                        </span>
                      ) : null}
                      {match.scope === 'nearest_fallback' ? (
                        <span className="ml-1 rounded-full bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700">
                          Beyond ~{MAP_PAIR_RADIUS_MINUTES} min
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span className="shrink-0 text-right font-ge text-xs font-bold text-gs-green">
                    {formatApproxDriveLabel(match.drive)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function HotelCoursesList({
  matches,
  activeCourseId,
  onSelectCourse
}: {
  readonly matches: readonly MatchedCourseByDrive[]
  readonly activeCourseId: string | null
  readonly onSelectCourse: (courseId: string) => void
}) {
  if (matches.length === 0) {
    return (
      <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-sm text-slate-600">
        No mapped courses near this hotel yet.
      </p>
    )
  }
  return (
    <ul className="m-0 list-none space-y-2 p-0">
      {matches.map((match) => {
        const active = match.course.id === activeCourseId
        return (
          <li key={match.course.id}>
            <button
              type="button"
              onClick={() => onSelectCourse(match.course.id)}
              aria-pressed={active}
              className={cx(
                'flex w-full min-h-11 items-center justify-between gap-3 rounded-xl px-3 py-3 text-left ring-1 transition',
                active ? 'bg-emerald-50 ring-2 ring-gs-green' : 'bg-white ring-slate-200 hover:ring-slate-300'
              )}
            >
              <span className="min-w-0">
                <span className="block truncate font-ge text-sm font-extrabold text-gs-dark">
                  {match.course.name}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">
                  {match.course.region} · {COURSE_TIER_LABEL[match.course.tier]}
                  {match.scope === 'nearest_fallback' ? (
                    <span className="ml-1 rounded-full bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700">
                      Beyond ~{MAP_PAIR_RADIUS_MINUTES} min
                    </span>
                  ) : null}
                </span>
              </span>
              <span className="shrink-0 text-right font-ge text-xs font-bold text-gs-green">
                {formatApproxDriveLabel(match.drive)}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
