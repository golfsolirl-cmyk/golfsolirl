import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import type { LatLngExpression, Map as LeafletMap, Marker } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { CoastalCourse } from '../data/coastal-golf-data'
import { attachLeafletScrollGuard, type LeafletScrollGuardHandle } from '../lib/leaflet-scroll-guard'
import {
  approxRoadDriveBetween,
  type ApproxRoadDrive,
  type MatchedHotelByDrive
} from '../lib/map-drive-pairing'
import {
  ensureMalagaAirportMarker,
  MALAGA_AIRPORT_PIN,
  removeMalagaAirportMarker
} from '../lib/malaga-airport-map-marker'
import type { MapHotelPin } from '../lib/unique-map-hotels'
import { cx } from '../lib/utils'
import { MapTapToActivate } from './map-tap-to-activate'

const TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'
const TILE_ATTR = 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ'

export type CourseHotelDriveMiniMapProps = {
  readonly selectedCourses: readonly CoastalCourse[]
  readonly hotelMatches: readonly MatchedHotelByDrive[]
  readonly selectedHotel: MapHotelPin | null
  readonly showAirportTransfer: boolean
  readonly showCourseTransfers: boolean
  readonly onSelectCourse: (courseId: string) => void
  readonly onSelectHotel: (hotelId: string) => void
  readonly className?: string
}

function makeDotIcon(color: string, selected: boolean) {
  const size = selected ? 14 : 10
  return L.divIcon({
    className: 'gsol-drive-mini-dot',
    html: `<div style="width:${size}px;height:${size}px;border-radius:999px;background:${color};border:2px solid #fff;box-shadow:0 2px 6px rgba(6,32,22,0.2)"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  })
}

function curvedLatLngs(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
  steps = 16
): LatLngExpression[] {
  const midLat = (a.lat + b.lat) / 2
  const midLng = (a.lng + b.lng) / 2
  const dx = b.lng - a.lng
  const dy = b.lat - a.lat
  const ctrlLat = midLat + dx * 0.16
  const ctrlLng = midLng - dy * 0.16
  const pts: LatLngExpression[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const u = 1 - t
    pts.push([
      u * u * a.lat + 2 * u * t * ctrlLat + t * t * b.lat,
      u * u * a.lng + 2 * u * t * ctrlLng + t * t * b.lng
    ])
  }
  return pts
}

function aboutMinutes(drive: ApproxRoadDrive): string {
  return `about ${drive.minutes} min`
}

function shortHotelName(name: string): string {
  return name.length > 28 ? `${name.slice(0, 26)}…` : name
}

type SimpleLeg = {
  readonly key: string
  readonly label: string
  readonly path: LatLngExpression[]
  readonly color: string
}

/**
 * Compact quote-form map: selected places, AGP plane, and plain journey lines.
 */
export function CourseHotelDriveMiniMap({
  selectedCourses,
  hotelMatches,
  selectedHotel,
  showAirportTransfer,
  showCourseTransfers,
  onSelectCourse,
  onSelectHotel,
  className
}: CourseHotelDriveMiniMapProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const airportRef = useRef<Marker | null>(null)
  const pinsRef = useRef<L.LayerGroup | null>(null)
  const routeRef = useRef<L.LayerGroup | null>(null)
  const scrollGuardRef = useRef<LeafletScrollGuardHandle | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [interactive, setInteractive] = useState(false)

  const legs = useMemo(() => {
    const out: SimpleLeg[] = []
    const agp = MALAGA_AIRPORT_PIN
    if (showAirportTransfer) {
      if (selectedHotel) {
        const drive = approxRoadDriveBetween(agp.lat, agp.lng, selectedHotel.lat, selectedHotel.lng)
        out.push({
          key: 'agp-hotel',
          label: `Málaga Airport to ${shortHotelName(selectedHotel.name)}, ${aboutMinutes(drive)}`,
          path: curvedLatLngs(agp, selectedHotel),
          color: '#c9a227'
        })
      } else if (selectedCourses[0]) {
        const c = selectedCourses[0]
        const drive = approxRoadDriveBetween(agp.lat, agp.lng, c.lat, c.lng)
        out.push({
          key: 'agp-course',
          label: `Málaga Airport to ${c.name}, ${aboutMinutes(drive)}`,
          path: curvedLatLngs(agp, c),
          color: '#c9a227'
        })
      }
    }
    if (showCourseTransfers && selectedHotel) {
      for (const course of selectedCourses) {
        const drive = approxRoadDriveBetween(
          selectedHotel.lat,
          selectedHotel.lng,
          course.lat,
          course.lng
        )
        out.push({
          key: `hotel-${course.id}`,
          label: `${shortHotelName(selectedHotel.name)} to ${course.name}, ${aboutMinutes(drive)}`,
          path: curvedLatLngs(selectedHotel, course),
          color: '#0b3b2c'
        })
      }
    }
    return out
  }, [selectedCourses, selectedHotel, showAirportTransfer, showCourseTransfers])

  const caption =
    legs.length > 0
      ? null
      : showAirportTransfer && !selectedHotel && selectedCourses.length === 0
        ? 'Choose a hotel or course to see the airport run.'
        : showAirportTransfer && !selectedHotel
          ? 'Choose a hotel to show the airport transfer.'
          : 'Tap a pin to choose a course or hotel.'

  useEffect(() => {
    if (!hostRef.current || mapRef.current) return
    const map = L.map(hostRef.current, {
      center: [36.52, -4.85],
      zoom: 9,
      scrollWheelZoom: false,
      zoomControl: false,
      attributionControl: false,
      dragging: false,
      touchZoom: false,
      doubleClickZoom: false
    })
    L.tileLayer(TILE_URL, { attribution: TILE_ATTR, maxZoom: 16 }).addTo(map)
    pinsRef.current = L.layerGroup().addTo(map)
    routeRef.current = L.layerGroup().addTo(map)
    ensureMalagaAirportMarker(map, airportRef, { interactive: false, zIndexOffset: 900 })
    mapRef.current = map
    scrollGuardRef.current = attachLeafletScrollGuard(map, hostRef.current)
    setMapReady(true)
    return () => {
      scrollGuardRef.current?.destroy()
      scrollGuardRef.current = null
      removeMalagaAirportMarker(map, airportRef)
      map.remove()
      mapRef.current = null
      pinsRef.current = null
      routeRef.current = null
      setMapReady(false)
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return
    if (interactive) {
      map.dragging.enable()
      map.touchZoom.enable()
      map.doubleClickZoom.enable()
      scrollGuardRef.current?.activate()
    } else {
      map.dragging.disable()
      map.touchZoom.disable()
      map.doubleClickZoom.disable()
    }
  }, [interactive, mapReady])

  useEffect(() => {
    const map = mapRef.current
    const pins = pinsRef.current
    const routes = routeRef.current
    if (!map || !mapReady || !pins || !routes) return

    pins.clearLayers()
    routes.clearLayers()

    for (const course of selectedCourses) {
      const marker = L.marker([course.lat, course.lng], {
        icon: makeDotIcon('#d4a843', true),
        title: course.name,
        zIndexOffset: 400
      })
      marker.on('click', () => onSelectCourse(course.id))
      marker.bindTooltip(course.name, { direction: 'top', offset: [0, -6], opacity: 0.95 })
      pins.addLayer(marker)
    }

    // Only the chosen hotel, plus up to 3 nearby options when none chosen yet.
    const hotelPins: MapHotelPin[] = selectedHotel
      ? [selectedHotel]
      : hotelMatches.slice(0, 3).map((m) => m.hotel)

    for (const hotel of hotelPins) {
      const selected = selectedHotel?.id === hotel.id
      const marker = L.marker([hotel.lat, hotel.lng], {
        icon: makeDotIcon('#0b3b2c', selected),
        title: hotel.name,
        zIndexOffset: selected ? 500 : 250
      })
      marker.on('click', () => onSelectHotel(hotel.id))
      marker.bindTooltip(hotel.name, { direction: 'top', offset: [0, -6], opacity: 0.95 })
      pins.addLayer(marker)
    }

    for (const leg of legs) {
      routes.addLayer(
        L.polyline(leg.path, {
          color: leg.color,
          weight: 3,
          opacity: 0.8,
          lineCap: 'round',
          lineJoin: 'round'
        })
      )
    }

    const boundsPoints: LatLngExpression[] = [[MALAGA_AIRPORT_PIN.lat, MALAGA_AIRPORT_PIN.lng]]
    for (const c of selectedCourses) boundsPoints.push([c.lat, c.lng])
    for (const h of hotelPins) boundsPoints.push([h.lat, h.lng])
    if (boundsPoints.length > 1) {
      try {
        map.fitBounds(L.latLngBounds(boundsPoints), { padding: [24, 24], maxZoom: 11, animate: true })
      } catch {
        /* empty */
      }
    }
    window.setTimeout(() => map.invalidateSize(), 80)
  }, [
    mapReady,
    selectedCourses,
    hotelMatches,
    selectedHotel,
    legs,
    onSelectCourse,
    onSelectHotel
  ])

  return (
    <div className={cx('overflow-hidden rounded-2xl ring-1 ring-slate-200 bg-[#eef2ef]', className)}>
      <MapTapToActivate
        className="relative h-[200px] w-full sm:h-[240px]"
        label="Tap to use the map"
        active={interactive}
        onActivate={() => setInteractive(true)}
      >
        <div ref={hostRef} className="h-full w-full" role="img" aria-label="Trip map" />
      </MapTapToActivate>
      <div className="border-t border-slate-200/80 bg-white px-3 py-2.5">
        {legs.length > 0 ? (
          <ul className="m-0 list-none space-y-1 p-0">
            {legs.map((leg) => (
              <li key={leg.key} className="font-ge text-sm leading-snug text-gs-dark">
                {leg.label}
              </li>
            ))}
          </ul>
        ) : (
          <p className="font-ge text-sm text-slate-600">{caption}</p>
        )}
      </div>
    </div>
  )
}
