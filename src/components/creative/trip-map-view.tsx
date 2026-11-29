import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import type { DivIcon, Map as LeafletMap, Marker } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { COURSES } from '../../data/coastal-golf-data'
import { MapTapToActivate } from '../map-tap-to-activate'
import { attachLeafletScrollGuard, type LeafletScrollGuardHandle } from '../../lib/leaflet-scroll-guard'
import {
  APPROX_DRIVE_DISCLAIMER,
  approxDriveMinutesFromStraightLine
} from '../../lib/approx-drive-minutes'
import { getUniqueMapHotels, MALAGA_AIRPORT_PIN } from '../../lib/unique-map-hotels'
import { buildTripQuoteHref } from '../../lib/trip-quote-services'
import { cx } from '../../lib/utils'
import { GeButton } from '../../pages/golf-experience/components/ge-button'

type LayerFilter = 'all' | 'courses' | 'hotels'

type SelectedPin =
  | { readonly kind: 'airport' }
  | { readonly kind: 'course'; readonly id: string }
  | { readonly kind: 'hotel'; readonly id: string }

function makePin(color: string, selected: boolean): DivIcon {
  const size = selected ? 26 : 16
  return L.divIcon({
    className: 'gsol-leaflet-dot',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2.5px solid #fff;box-shadow:${
      selected ? '0 0 0 3px rgba(247,217,120,0.9),0 6px 16px rgba(0,0,0,0.35)' : '0 2px 8px rgba(0,0,0,0.28)'
    }"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  })
}

const COURSE_COLOR = 'linear-gradient(135deg,#0b3b2c,#136047)'
const HOTEL_COLOR = 'linear-gradient(135deg,#1e3a5f,#3d6b9a)'
const AIRPORT_COLOR = 'linear-gradient(135deg,#8a6a1f,#d4a843)'

/** Lazy Leaflet map: courses, unique hotels with coords, and Málaga Airport. */
export function TripMapView() {
  const mapRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<LeafletMap | null>(null)
  const markersRef = useRef<Record<string, Marker>>({})
  const scrollGuardRef = useRef<LeafletScrollGuardHandle | null>(null)

  const hotels = useMemo(() => getUniqueMapHotels(), [])
  const [layer, setLayer] = useState<LayerFilter>('all')
  const [selected, setSelected] = useState<SelectedPin | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [mapInteractive, setMapInteractive] = useState(false)
  const [shouldMountMap, setShouldMountMap] = useState(false)

  useEffect(() => {
    const node = mapRef.current
    if (!node) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldMountMap(true)
          observer.disconnect()
        }
      },
      { rootMargin: '200px' }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const select = useCallback((pin: SelectedPin | null) => setSelected(pin), [])

  useEffect(() => {
    if (!shouldMountMap || !mapRef.current || mapInstanceRef.current) return

    const map = L.map(mapRef.current, {
      scrollWheelZoom: false,
      zoomControl: true,
      attributionControl: true
    }).setView([36.48, -4.85], 9)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18
    }).addTo(map)

    mapInstanceRef.current = map
    scrollGuardRef.current = attachLeafletScrollGuard(map, mapRef.current, { initiallyActive: false })
    setMapReady(true)

    const onResize = () => map.invalidateSize()
    window.addEventListener('resize', onResize)

    return () => {
      window.removeEventListener('resize', onResize)
      scrollGuardRef.current?.destroy()
      scrollGuardRef.current = null
      map.remove()
      mapInstanceRef.current = null
      markersRef.current = {}
      setMapReady(false)
    }
  }, [shouldMountMap])

  useEffect(() => {
    if (!mapInteractive) return
    scrollGuardRef.current?.activate()
    mapInstanceRef.current?.invalidateSize()
  }, [mapInteractive])

  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map || !mapReady) return

    for (const marker of Object.values(markersRef.current)) {
      marker.remove()
    }
    markersRef.current = {}

    const showCourses = layer === 'all' || layer === 'courses'
    const showHotels = layer === 'all' || layer === 'hotels'

    const airportSelected = selected?.kind === 'airport'
    const airportMarker = L.marker([MALAGA_AIRPORT_PIN.lat, MALAGA_AIRPORT_PIN.lng], {
      icon: makePin(AIRPORT_COLOR, airportSelected),
      title: MALAGA_AIRPORT_PIN.name,
      keyboard: true
    }).addTo(map)
    airportMarker.on('click', () => select({ kind: 'airport' }))
    markersRef.current[MALAGA_AIRPORT_PIN.id] = airportMarker

    if (showCourses) {
      for (const course of COURSES) {
        const isSelected = selected?.kind === 'course' && selected.id === course.id
        const marker = L.marker([course.lat, course.lng], {
          icon: makePin(COURSE_COLOR, isSelected),
          title: course.name,
          keyboard: true
        }).addTo(map)
        marker.on('click', () => select({ kind: 'course', id: course.id }))
        markersRef.current[course.id] = marker
      }
    }

    if (showHotels) {
      for (const hotel of hotels) {
        const isSelected = selected?.kind === 'hotel' && selected.id === hotel.id
        const marker = L.marker([hotel.lat, hotel.lng], {
          icon: makePin(HOTEL_COLOR, isSelected),
          title: hotel.name,
          keyboard: true
        }).addTo(map)
        marker.on('click', () => select({ kind: 'hotel', id: hotel.id }))
        markersRef.current[hotel.id] = marker
      }
    }
  }, [hotels, layer, mapReady, select, selected])

  const detail = useMemo(() => {
    if (!selected) return null
    if (selected.kind === 'airport') {
      return {
        title: MALAGA_AIRPORT_PIN.name,
        meta: 'Arrivals · Meet & Greet by Irish drivers',
        approx: null as null | { minutes: number; km: number },
        quoteHref: buildTripQuoteHref({
          from: 'trip-map',
          transfers: true,
          accommodation: true,
          golf: true
        })
      }
    }
    if (selected.kind === 'course') {
      const course = COURSES.find((c) => c.id === selected.id)
      if (!course) return null
      const approx = approxDriveMinutesFromStraightLine(
        MALAGA_AIRPORT_PIN.lat,
        MALAGA_AIRPORT_PIN.lng,
        course.lat,
        course.lng
      )
      return {
        title: course.name,
        meta: `${course.region} · ${course.tier}`,
        approx,
        quoteHref: buildTripQuoteHref({
          from: 'trip-map',
          courses: [course.name],
          golf: true,
          transfers: true,
          accommodation: true
        })
      }
    }
    const hotel = hotels.find((h) => h.id === selected.id)
    if (!hotel) return null
    const approx = approxDriveMinutesFromStraightLine(
      MALAGA_AIRPORT_PIN.lat,
      MALAGA_AIRPORT_PIN.lng,
      hotel.lat,
      hotel.lng
    )
    return {
      title: hotel.name,
      meta: `${hotel.stars}★ accommodation`,
      approx,
      quoteHref: buildTripQuoteHref({
        from: 'trip-map',
        transfers: true,
        accommodation: true,
        golf: true
      })
    }
  }, [hotels, selected])

  return (
    <section id="trip-map" className="border-t border-chrome-200/80 bg-cream/50 py-12 sm:py-14" aria-label="Trip map">
      <div className="mx-auto max-w-[1100px] px-5 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-brand-700">
              Trip map
            </p>
            <h2 className="mt-2 font-ge text-[1.45rem] font-extrabold text-gs-dark sm:text-[1.65rem]">
              Courses, hotels &amp; Málaga Airport
            </h2>
            <p className="mt-2 max-w-[36rem] font-ge text-base leading-7 text-ge-gray600">
              Real coordinates from our Costa corridor data. Drive times are approximate from straight-line
              distance only.
            </p>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Map layers">
            {(
              [
                ['all', 'All'],
                ['courses', 'Courses'],
                ['hotels', 'Hotels']
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setLayer(id)}
                className={cx(
                  'min-h-10 rounded-full px-4 font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.12em]',
                  layer === id
                    ? 'bg-gs-green text-white'
                    : 'bg-white text-gs-dark ring-1 ring-gs-dark/10 hover:bg-cream'
                )}
                aria-pressed={layer === id}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-4 font-ge text-xs text-ge-gray600">
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-gs-green" aria-hidden /> Courses
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#3d6b9a]" aria-hidden /> Hotels
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#d4a843]" aria-hidden /> Málaga Airport
          </span>
        </div>

        <MapTapToActivate
          className="mt-5 h-[min(62vh,520px)] overflow-hidden rounded-2xl ring-1 ring-gs-dark/10"
          active={mapInteractive}
          onActivate={() => setMapInteractive(true)}
          label="Tap to use the trip map"
        >
          <div ref={mapRef} className="h-full w-full bg-ge-gray100" />
        </MapTapToActivate>

        <p className="mt-3 font-ge text-sm leading-6 text-ge-gray500">{APPROX_DRIVE_DISCLAIMER}</p>

        {detail ? (
          <div className="mt-6 rounded-2xl bg-white p-5 ring-1 ring-gs-dark/8 sm:p-6">
            <h3 className="font-ge text-lg font-extrabold text-gs-dark">{detail.title}</h3>
            <p className="mt-1 font-ge text-sm text-ge-gray600">{detail.meta}</p>
            {detail.approx ? (
              <p className="mt-3 font-ge text-sm text-gs-dark">
                Approx. {detail.approx.minutes} min from AGP ({detail.approx.km} km straight-line)
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-3">
              <GeButton href={detail.quoteHref} variant="gs-green">
                Add to my trip
              </GeButton>
              <GeButton href="/golf-map" variant="outline-gs-green">
                Courses-only map
              </GeButton>
            </div>
          </div>
        ) : (
          <p className="mt-6 font-ge text-sm text-ge-gray600">
            Select a pin to see details and add it toward a quote.
          </p>
        )}
      </div>
    </section>
  )
}
