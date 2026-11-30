import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import type { Map as LeafletMap, Marker } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import { MapTapToActivate } from '../map-tap-to-activate'
import { COURSES } from '../../data/coastal-golf-data'
import { useMapFullscreen } from '../../hooks/use-map-fullscreen'
import { attachLeafletScrollGuard, type LeafletScrollGuardHandle } from '../../lib/leaflet-scroll-guard'
import {
  ensureMalagaAirportMarker,
  makeMalagaAirportPlaneIcon,
  MALAGA_AIRPORT_PIN,
  removeMalagaAirportMarker
} from '../../lib/malaga-airport-map-marker'
import {
  COURSE_TIER_LABEL,
  formatApproxDriveLabel,
  MAP_PAIR_DRIVE_DISCLAIMER,
  MAP_PAIR_RADIUS_MINUTES,
  matchHotelsForCourse,
  type MatchedHotelRecommendation
} from '../../lib/course-hotel-tier-match'
import {
  matchCoursesForHotelByDrive,
  type MatchedCourseByDrive
} from '../../lib/map-drive-pairing'
import { getUniqueMapHotels } from '../../lib/unique-map-hotels'
import {
  buildTripMapPlaces,
  filterTripMapPlaces,
  TRIP_MAP_BOUNDS,
  type TripMapFilter,
  type TripMapPlace
} from '../../lib/trip-map-places'
import { buildTripQuoteHref } from '../../lib/trip-quote-services'
import { cx } from '../../lib/utils'
import { GeButton } from '../../pages/golf-experience/components/ge-button'

const FILTERS: { id: TripMapFilter; label: string }[] = [
  { id: 'both', label: 'Both' },
  { id: 'courses', label: 'Courses' },
  { id: 'hotels', label: 'Hotels' }
]

type DetailTab = 'place' | 'accommodation' | 'courses'

/**
 * Esri Light Gray Canvas — muted out of the box (no CSS filter).
 * Must stay allowlisted in vercel.json img-src (was the production break).
 */
const TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'
const TILE_ATTR = 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ'

function pinHtml(kind: TripMapPlace['kind'], selected: boolean): string {
  const size = selected ? 42 : 34
  const ring = selected
    ? 'box-shadow:0 0 0 3px rgba(212,168,67,0.95),0 8px 18px rgba(6,32,22,0.28);'
    : 'box-shadow:0 4px 12px rgba(6,32,22,0.22);'
  if (kind === 'course') {
    return `<div style="width:${size}px;height:${size}px;border-radius:999px;background:#d4a843;border:2px solid #fff;display:flex;align-items:center;justify-content:center;${ring}" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 22V3.5" stroke="#062016" stroke-width="2.2" stroke-linecap="round"/><path d="M7 4.2 18 8.2 7 12.2V4.2Z" fill="#062016"/></svg></div>`
  }
  if (kind === 'hotel') {
    return `<div style="width:${size}px;height:${size}px;border-radius:999px;background:#0b3b2c;border:2px solid #fff;display:flex;align-items:center;justify-content:center;${ring}" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M3 18V10.5A2.5 2.5 0 0 1 5.5 8H14v10" stroke="#f7f3ea" stroke-width="2" stroke-linecap="round"/><path d="M14 11h4.5A2.5 2.5 0 0 1 21 13.5V18" stroke="#f7f3ea" stroke-width="2" stroke-linecap="round"/><path d="M2 18h20" stroke="#f7f3ea" stroke-width="2" stroke-linecap="round"/><path d="M7 12h2M7 15h2" stroke="#f7f3ea" stroke-width="1.8" stroke-linecap="round"/></svg></div>`
  }
  // Airport pins use makeMalagaAirportPlaneIcon (permanent, non-clustered).
  return ''
}

function makePin(kind: TripMapPlace['kind'], selected: boolean): L.DivIcon {
  if (kind === 'airport') {
    return makeMalagaAirportPlaneIcon(selected)
  }
  const size = selected ? 42 : 34
  return L.divIcon({
    className: 'gsol-trip-map-pin',
    html: pinHtml(kind, selected),
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2]
  })
}

function PlaceCard({
  place,
  active,
  onSelect,
  compact = false
}: {
  readonly place: TripMapPlace
  readonly active: boolean
  readonly onSelect: () => void
  readonly compact?: boolean
}) {
  return (
    <article
      id={`trip-map-card-${place.id}`}
      className={cx(
        'overflow-hidden rounded-xl bg-white transition ring-1',
        active ? 'ring-2 ring-brand-500 shadow-[0_10px_22px_rgba(6,32,22,0.12)]' : 'ring-gs-dark/8 hover:ring-gs-dark/16'
      )}
    >
      <button type="button" className="flex w-full min-h-11 gap-2.5 p-2 text-left" onClick={onSelect} aria-pressed={active}>
        <img
          src={place.photo}
          alt=""
          loading="lazy"
          decoding="async"
          className={cx('shrink-0 rounded-lg object-cover', compact ? 'h-12 w-12' : 'h-14 w-16')}
        />
        <span className="min-w-0 self-center">
          <span className="block truncate font-ge text-[0.9rem] font-extrabold text-gs-dark">{place.name}</span>
          <span className="mt-0.5 block truncate font-ge text-sm text-ge-gray600">{place.area}</span>
        </span>
      </button>
    </article>
  )
}

/** Compact anchored pin card — must not dominate the map. */
function SelectedDetail({
  place,
  onClose,
  detailTab,
  onDetailTab,
  hotelMatches,
  courseMatches,
  selectedHotelId,
  onSelectHotel,
  onSelectCourse
}: {
  readonly place: TripMapPlace
  readonly onClose: () => void
  readonly detailTab: DetailTab
  readonly onDetailTab: (tab: DetailTab) => void
  readonly hotelMatches: readonly MatchedHotelRecommendation[] | null
  readonly courseMatches: readonly MatchedCourseByDrive[] | null
  readonly selectedHotelId: string | null
  readonly onSelectHotel: (id: string | null) => void
  readonly onSelectCourse: (courseId: string) => void
}) {
  const showAccommodation = place.kind === 'course'
  const showCourses = place.kind === 'hotel'
  const course = showAccommodation ? COURSES.find((c) => c.id === place.id) : null
  const matchMeta = course ? matchHotelsForCourse(course) : null
  const selectedMatch =
    hotelMatches && selectedHotelId
      ? hotelMatches.find((m) => m.hotel.id === selectedHotelId) ?? null
      : null
  const hotelCourseMeta =
    showCourses && courseMatches
      ? {
          usedNearestFallback: courseMatches.every((m) => m.scope === 'nearest_fallback'),
          matches: courseMatches
        }
      : null

  return (
    <div className="overflow-hidden rounded-2xl bg-white/98 shadow-[0_14px_32px_rgba(6,32,22,0.18)] ring-1 ring-gs-dark/10 backdrop-blur-sm">
      <div className="relative flex gap-2.5 p-2.5">
        <img
          src={place.photo}
          alt={place.photoAlt}
          className="h-[4.5rem] w-[5.25rem] shrink-0 rounded-xl object-cover"
          loading="lazy"
        />
        <div className="min-w-0 flex-1 pr-7">
          <p className="font-ge text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-brand-700">
            {place.kind === 'course' ? 'Course' : place.kind === 'hotel' ? 'Hotel' : 'Airport'}
            {course ? ` · ${COURSE_TIER_LABEL[course.tier]}` : null}
          </p>
          <h3 className="mt-0.5 truncate font-ge text-base font-extrabold leading-snug text-gs-dark">{place.name}</h3>
          <p className="truncate font-ge text-xs text-ge-gray600">{place.area}</p>
          {place.approxKmFromAgp != null ? (
            <p className="mt-1 font-ge text-xs text-gs-dark">
              Approx. {place.approxKmFromAgp} km from Málaga Airport
              <span className="text-ge-gray500"> · straight-line</span>
            </p>
          ) : (
            <p className="mt-1 font-ge text-xs text-gs-dark">Málaga Airport · Meet &amp; Greet</p>
          )}
        </div>
        <button
          type="button"
          className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white font-ge text-base text-gs-dark shadow ring-1 ring-gs-dark/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          aria-label="Close"
          onClick={onClose}
        >
          ×
        </button>
      </div>

      {showAccommodation || showCourses ? (
        <div
          className="mx-2.5 mb-2 flex rounded-xl bg-slate-100 p-1"
          role="tablist"
          aria-label={showAccommodation ? 'Course or accommodation' : 'Hotel or courses'}
        >
          {(showAccommodation
            ? ([
                { id: 'place' as const, label: 'Course' },
                { id: 'accommodation' as const, label: 'Accommodation' }
              ] as const)
            : ([
                { id: 'place' as const, label: 'Hotel' },
                { id: 'courses' as const, label: 'Courses' }
              ] as const)
          ).map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={detailTab === id}
              onClick={() => onDetailTab(id)}
              className={cx(
                'flex flex-1 items-center justify-center rounded-lg py-2 font-ge text-[0.7rem] font-extrabold uppercase tracking-[0.08em] transition',
                detailTab === id ? 'bg-white text-gs-dark shadow-sm' : 'text-ge-gray500'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}

      {showAccommodation && detailTab === 'accommodation' && matchMeta ? (
        <div className="max-h-[min(36vh,240px)] space-y-1.5 overflow-y-auto border-t border-gs-dark/8 px-2.5 py-2">
          <p className="font-ge text-[0.68rem] text-ge-gray600">
            Matching {COURSE_TIER_LABEL[course!.tier]} stay ({matchMeta.targetStars}★)
            {matchMeta.usedNearestFallback
              ? ` — none within ~${MAP_PAIR_RADIUS_MINUTES} min; nearest 3`
              : matchMeta.usedAdjacentTier
                ? ' — adjacent tiers in range'
                : ` within ~${MAP_PAIR_RADIUS_MINUTES} min`}
            . Approx. drive.
          </p>
          {matchMeta.matches.length === 0 ? (
            <p className="py-2 text-center font-ge text-xs text-ge-gray500">No mapped hotels in this tier band.</p>
          ) : (
            matchMeta.matches.map((match) => {
              const active = match.hotel.id === selectedHotelId
              return (
                <button
                  key={match.hotel.id}
                  type="button"
                  onClick={() => onSelectHotel(active ? null : match.hotel.id)}
                  aria-pressed={active}
                  className={cx(
                    'flex w-full min-h-10 items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left ring-1 transition',
                    active ? 'bg-amber-50 ring-amber-400' : 'bg-white ring-gs-dark/8 hover:ring-gs-dark/16'
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-ge text-xs font-extrabold text-gs-dark">{match.hotel.name}</span>
                    <span className="text-[0.65rem] text-ge-gray500">
                      {match.stars}★ · {match.tierLabel}
                      {match.matchKind === 'adjacent' ? ' · adjacent' : ''}
                      {match.scope === 'nearest_fallback' ? ` · beyond ~${MAP_PAIR_RADIUS_MINUTES} min` : ''}
                    </span>
                  </span>
                  <span className="shrink-0 text-right font-ge text-[0.65rem] font-bold text-brand-700">
                    {formatApproxDriveLabel(match.drive)}
                  </span>
                </button>
              )
            })
          )}
          {selectedMatch ? (
            <GeButton
              href={buildTripQuoteHref({
                from: 'trip-map',
                courses: [place.name],
                hotels: [selectedMatch.hotel.name],
                hotel: selectedMatch.hotel.name,
                golf: true,
                accommodation: true,
                transfers: true
              })}
              variant="gs-green"
              size="sm"
              className="w-full"
            >
              Add hotel to my trip
            </GeButton>
          ) : null}
        </div>
      ) : showCourses && detailTab === 'courses' && hotelCourseMeta ? (
        <div className="max-h-[min(36vh,240px)] space-y-1.5 overflow-y-auto border-t border-gs-dark/8 px-2.5 py-2">
          <p className="font-ge text-[0.68rem] text-ge-gray600">
            {hotelCourseMeta.usedNearestFallback
              ? `None within ~${MAP_PAIR_RADIUS_MINUTES} min — nearest 3`
              : `Within ~${MAP_PAIR_RADIUS_MINUTES} min`}
            . {MAP_PAIR_DRIVE_DISCLAIMER}
          </p>
          {hotelCourseMeta.matches.length === 0 ? (
            <p className="py-2 text-center font-ge text-xs text-ge-gray500">No mapped courses near this hotel.</p>
          ) : (
            hotelCourseMeta.matches.map((match) => (
              <button
                key={match.course.id}
                type="button"
                onClick={() => onSelectCourse(match.course.id)}
                className="flex w-full min-h-10 items-center justify-between gap-2 rounded-lg bg-white px-2 py-1.5 text-left ring-1 ring-gs-dark/8 transition hover:ring-gs-dark/16"
              >
                <span className="min-w-0">
                  <span className="block truncate font-ge text-xs font-extrabold text-gs-dark">{match.course.name}</span>
                  <span className="text-[0.65rem] text-ge-gray500">
                    {match.course.region} · {COURSE_TIER_LABEL[match.course.tier]}
                    {match.scope === 'nearest_fallback' ? ` · beyond ~${MAP_PAIR_RADIUS_MINUTES} min` : ''}
                  </span>
                </span>
                <span className="shrink-0 text-right font-ge text-[0.65rem] font-bold text-brand-700">
                  {formatApproxDriveLabel(match.drive)}
                </span>
              </button>
            ))
          )}
        </div>
      ) : (
        <div className="relative flex gap-2 border-t border-gs-dark/8 px-2.5 py-2">
          <GeButton href={place.detailsHref} variant="outline-gs-green" size="sm" className="flex-1">
            View details
          </GeButton>
          <GeButton href={place.quoteHref} variant="gs-green" size="sm" className="flex-1">
            Add to my trip
          </GeButton>
        </div>
      )}
    </div>
  )
}

/** Premium Costa corridor trip map — large viewport map, CSP-safe OSM tiles, synced list. */
export function TripMapView() {
  const allPlaces = useMemo(() => buildTripMapPlaces(), [])
  const mapRef = useRef<HTMLDivElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const sectionRef = useRef<HTMLElement | null>(null)
  const mapInstanceRef = useRef<LeafletMap | null>(null)
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null)
  const markersRef = useRef<Record<string, Marker>>({})
  const airportMarkerRef = useRef<Marker | null>(null)
  const scrollGuardRef = useRef<LeafletScrollGuardHandle | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)

  const [filter, setFilter] = useState<TripMapFilter>('both')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<DetailTab>('place')
  const [selectedHotelId, setSelectedHotelId] = useState<string | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [mapInteractive, setMapInteractive] = useState(false)
  const [shouldMountMap, setShouldMountMap] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [listCollapsed, setListCollapsed] = useState(false)
  const { fullscreen, toggle: toggleFullscreen } = useMapFullscreen(sectionRef)

  const selected = useMemo(
    () => (selectedId ? allPlaces.find((p) => p.id === selectedId) ?? null : null),
    [allPlaces, selectedId]
  )

  const selectedCourse = useMemo(
    () => (selected?.kind === 'course' ? COURSES.find((c) => c.id === selected.id) ?? null : null),
    [selected]
  )

  const selectedMapHotel = useMemo(() => {
    if (selected?.kind !== 'hotel') return null
    return getUniqueMapHotels().find((h) => h.id === selected.id) ?? null
  }, [selected])

  const hotelMatch = useMemo(
    () => (selectedCourse ? matchHotelsForCourse(selectedCourse) : null),
    [selectedCourse]
  )

  const courseMatch = useMemo(
    () => (selectedMapHotel ? matchCoursesForHotelByDrive(selectedMapHotel) : null),
    [selectedMapHotel]
  )

  const matchedHotelIds = useMemo(() => {
    if (!hotelMatch || detailTab !== 'accommodation') return null
    return new Set(hotelMatch.matches.map((m) => m.hotel.id))
  }, [hotelMatch, detailTab])

  const matchedCourseIds = useMemo(() => {
    if (!courseMatch || detailTab !== 'courses') return null
    return new Set(courseMatch.matches.map((m) => m.course.id))
  }, [courseMatch, detailTab])

  const visible = useMemo(() => {
    const base = filterTripMapPlaces(allPlaces, filter)
    if (matchedHotelIds && selectedCourse) {
      return base.filter(
        (p) => p.kind === 'airport' || p.id === selectedCourse.id || (p.kind === 'hotel' && matchedHotelIds.has(p.id))
      )
    }
    if (matchedCourseIds && selectedMapHotel) {
      return base.filter(
        (p) =>
          p.kind === 'airport' ||
          p.id === selectedMapHotel.id ||
          (p.kind === 'course' && matchedCourseIds.has(p.id))
      )
    }
    return base
  }, [allPlaces, filter, matchedHotelIds, selectedCourse, matchedCourseIds, selectedMapHotel])

  const listPlaces = useMemo(() => {
    if (selectedCourse && detailTab === 'accommodation' && hotelMatch) {
      const byId = new Map(allPlaces.filter((p) => p.kind === 'hotel').map((p) => [p.id, p]))
      return hotelMatch.matches
        .map((m) => byId.get(m.hotel.id))
        .filter((p): p is TripMapPlace => Boolean(p))
    }
    if (selectedMapHotel && detailTab === 'courses' && courseMatch) {
      const byId = new Map(allPlaces.filter((p) => p.kind === 'course').map((p) => [p.id, p]))
      return courseMatch.matches
        .map((m) => byId.get(m.course.id))
        .filter((p): p is TripMapPlace => Boolean(p))
    }
    return visible.filter((p) => p.kind !== 'airport')
  }, [selectedCourse, detailTab, hotelMatch, selectedMapHotel, courseMatch, allPlaces, visible])

  const selectPlace = useCallback((id: string | null) => {
    // Tapping a matched hotel while Accommodation is open keeps the course selected.
    if (
      id &&
      detailTab === 'accommodation' &&
      selectedCourse &&
      matchedHotelIds?.has(id)
    ) {
      setSelectedHotelId(id)
      setSheetOpen(false)
      return
    }
    // Tapping a matched course while Courses is open selects that course (syncs list).
    if (id && detailTab === 'courses' && matchedCourseIds?.has(id)) {
      setSelectedId(id)
      setDetailTab('place')
      setSelectedHotelId(null)
      setSheetOpen(false)
      return
    }
    const place = id ? allPlaces.find((p) => p.id === id) : null
    setSelectedId(id)
    setSelectedHotelId(null)
    if (place?.kind === 'hotel') {
      setDetailTab('courses')
    } else {
      setDetailTab('place')
    }
    if (id) setSheetOpen(false)
  }, [detailTab, selectedCourse, matchedHotelIds, matchedCourseIds, allPlaces])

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
      { rootMargin: '240px' }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!shouldMountMap || !mapRef.current || mapInstanceRef.current) return

    const map = L.map(mapRef.current, {
      zoomControl: false,
      attributionControl: true,
      scrollWheelZoom: false,
      dragging: false,
      touchZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false
    })

    L.tileLayer(TILE_URL, {
      attribution: TILE_ATTR,
      maxZoom: 16
    }).addTo(map)

    // Bottom-left keeps zoom clear of Hide list (top-right) and the toolbar Full screen control.
    L.control.zoom({ position: 'bottomleft' }).addTo(map)
    map.fitBounds(
      [
        [TRIP_MAP_BOUNDS[0][0], TRIP_MAP_BOUNDS[0][1]],
        [TRIP_MAP_BOUNDS[1][0], TRIP_MAP_BOUNDS[1][1]]
      ],
      { padding: [36, 36] }
    )

    const cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 52,
      spiderfyOnMaxZoom: true,
      disableClusteringAtZoom: 12,
      iconCreateFunction: (cl) => {
        const count = cl.getChildCount()
        const size = count > 12 ? 46 : count > 5 ? 40 : 34
        return L.divIcon({
          html: `<div style="width:${size}px;height:${size}px;border-radius:999px;background:#0b3b2c;border:2px solid #d4a843;color:#f7f3ea;display:flex;align-items:center;justify-content:center;font:700 13px/1 system-ui,sans-serif;box-shadow:0 6px 16px rgba(6,32,22,0.25)">${count}</div>`,
          className: 'gsol-trip-map-cluster',
          iconSize: L.point(size, size)
        })
      }
    })
    map.addLayer(cluster)
    clusterRef.current = cluster

    scrollGuardRef.current = attachLeafletScrollGuard(map, mapRef.current, { initiallyActive: false })
    mapInstanceRef.current = map
    setMapReady(true)

    const onResize = () => map.invalidateSize()
    window.addEventListener('resize', onResize)

    return () => {
      window.removeEventListener('resize', onResize)
      scrollGuardRef.current?.destroy()
      scrollGuardRef.current = null
      removeMalagaAirportMarker(map, airportMarkerRef)
      cluster.clearLayers()
      map.remove()
      mapInstanceRef.current = null
      clusterRef.current = null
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
    const t = window.setTimeout(() => mapInstanceRef.current?.invalidateSize(), 160)
    return () => window.clearTimeout(t)
  }, [sheetOpen, selectedId, fullscreen, listCollapsed])

  useEffect(() => {
    const map = mapInstanceRef.current
    const cluster = clusterRef.current
    if (!map || !cluster || !mapReady) return

    cluster.clearLayers()
    markersRef.current = {}

    // AGP is always on the map, never clustered, regardless of filter / accommodation tab.
    const airportWasMissing = !airportMarkerRef.current
    ensureMalagaAirportMarker(map, airportMarkerRef, {
      onClick: () => selectPlace(MALAGA_AIRPORT_PIN.id)
    })
    if (airportWasMissing && airportMarkerRef.current) {
      airportMarkerRef.current.on('mouseover', () => setHoveredId(MALAGA_AIRPORT_PIN.id))
      airportMarkerRef.current.on('mouseout', () =>
        setHoveredId((id) => (id === MALAGA_AIRPORT_PIN.id ? null : id))
      )
    }
    if (airportMarkerRef.current) {
      markersRef.current[MALAGA_AIRPORT_PIN.id] = airportMarkerRef.current
    }

    for (const place of visible) {
      if (place.kind === 'airport') continue
      const marker = L.marker([place.lat, place.lng], {
        icon: makePin(place.kind, false),
        title: place.name,
        keyboard: true,
        riseOnHover: true
      })
      marker.on('click', () => selectPlace(place.id))
      marker.on('mouseover', () => setHoveredId(place.id))
      marker.on('mouseout', () => setHoveredId((id) => (id === place.id ? null : id)))
      cluster.addLayer(marker)
      markersRef.current[place.id] = marker
    }
  }, [visible, mapReady, selectPlace])

  // Update pin highlight without rebuilding the cluster (avoids blanking tiles).
  useEffect(() => {
    if (!mapReady) return
    for (const place of visible) {
      if (place.kind === 'airport') {
        airportMarkerRef.current?.setIcon(
          makeMalagaAirportPlaneIcon(
            place.id === selectedId || place.id === hoveredId
          )
        )
        continue
      }
      const marker = markersRef.current[place.id]
      if (!marker) continue
      const matchedHotel =
        place.kind === 'hotel' && matchedHotelIds?.has(place.id) ? true : false
      const matchedCourse =
        place.kind === 'course' && matchedCourseIds?.has(place.id) ? true : false
      const active =
        place.id === selectedId ||
        place.id === hoveredId ||
        place.id === selectedHotelId ||
        (matchedHotel && detailTab === 'accommodation') ||
        (matchedCourse && detailTab === 'courses')
      marker.setIcon(makePin(place.kind, active))
    }
    // Keep AGP highlighted even when filtered out of `visible` side effects.
    if (!visible.some((p) => p.kind === 'airport') && airportMarkerRef.current) {
      airportMarkerRef.current.setIcon(
        makeMalagaAirportPlaneIcon(
          selectedId === MALAGA_AIRPORT_PIN.id || hoveredId === MALAGA_AIRPORT_PIN.id
        )
      )
    }
  }, [
    visible,
    mapReady,
    selectedId,
    hoveredId,
    selectedHotelId,
    matchedHotelIds,
    matchedCourseIds,
    detailTab
  ])

  useEffect(() => {
    if (!selectedId || !mapReady) return
    const map = mapInstanceRef.current
    const marker = markersRef.current[selectedId]
    const place = allPlaces.find((p) => p.id === selectedId)
    if (!map || !place) return
    // Gentle focus — avoid aggressive cluster zoom that can blank the tile pane.
    map.setView([place.lat, place.lng], Math.min(Math.max(map.getZoom(), 11), 12), { animate: true })
    if (marker && clusterRef.current?.hasLayer(marker) === false) {
      try {
        clusterRef.current.zoomToShowLayer(marker)
      } catch {
        /* pin may already be visible */
      }
    }
    const card = document.getElementById(`trip-map-card-${selectedId}`)
    card?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    window.setTimeout(() => map.invalidateSize(), 180)
  }, [selectedId, mapReady, allPlaces])

  return (
    <section
      id="trip-map"
      ref={sectionRef}
      className={cx(
        'scroll-mt-header bg-[#f4f7f5]',
        fullscreen && 'fixed inset-0 z-[200] flex flex-col bg-[#f4f7f5]'
      )}
      aria-label="Trip map"
      data-map-fullscreen={fullscreen ? 'true' : undefined}
    >
      <div
        className={cx(
          'mx-auto w-full px-2 sm:px-4 lg:px-5',
          fullscreen ? 'flex min-h-0 flex-1 flex-col py-3' : 'py-2 sm:py-3'
        )}
      >
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="font-ge text-[0.65rem] font-extrabold uppercase tracking-[0.16em] text-brand-700">Trip map</p>
            <h1 className="mt-1 font-ge text-[1.35rem] font-extrabold text-gs-dark sm:text-[1.55rem]">
              Costa del Sol at a glance
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex max-w-full flex-nowrap gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              role="group"
              aria-label="Show on map"
            >
              {FILTERS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={cx(
                    'min-h-10 shrink-0 rounded-full px-3.5 font-ge text-[0.7rem] font-extrabold uppercase tracking-[0.1em]',
                    filter === id ? 'bg-gs-green text-white' : 'bg-white text-gs-dark ring-1 ring-gs-dark/10'
                  )}
                  aria-pressed={filter === id}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-3.5 font-ge text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-gs-dark ring-1 ring-gs-dark/10"
              aria-pressed={fullscreen}
            >
              {fullscreen ? 'Exit full screen' : 'Full screen'}
            </button>
          </div>
        </div>

        <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 font-ge text-[0.7rem] text-ge-gray600">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#d4a843]" aria-hidden /> Course
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0b3b2c]" aria-hidden /> Hotel
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#d4a843] bg-[#136047]"
              aria-hidden
            >
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none">
                <path
                  d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5L21 16Z"
                  fill="#f7f3ea"
                />
              </svg>
            </span>
            Airport (AGP)
          </span>
        </div>

        <div
          ref={stageRef}
          className={cx(
            'gsol-trip-map-stage relative z-0 isolate overflow-hidden rounded-[1.25rem] ring-1 ring-gs-dark/10',
            fullscreen
              ? 'min-h-0 flex-1'
              : 'h-[calc(100dvh-11.5rem)] min-h-[420px] sm:min-h-[520px] lg:h-[calc(100vh-7.25rem)] lg:min-h-[640px]'
          )}
        >
          <MapTapToActivate
            className="absolute inset-0 h-full w-full"
            active={mapInteractive}
            onActivate={() => setMapInteractive(true)}
            label="Tap to use the trip map"
          >
            <div ref={mapRef} className="h-full w-full bg-[#e8ece7]" role="img" aria-label="Costa del Sol trip map" />
          </MapTapToActivate>

          {selected ? (
            <div
              className={cx(
                'pointer-events-auto absolute z-30 w-[min(100%-1.5rem,22rem)]',
                'left-3 top-3 sm:left-4 sm:top-4',
                sheetOpen && 'max-lg:top-auto max-lg:bottom-[min(40vh,260px)]'
              )}
            >
              <div className="relative">
                <SelectedDetail
                  place={selected}
                  onClose={() => selectPlace(null)}
                  detailTab={detailTab}
                  onDetailTab={setDetailTab}
                  hotelMatches={hotelMatch?.matches ?? null}
                  courseMatches={courseMatch?.matches ?? null}
                  selectedHotelId={selectedHotelId}
                  onSelectHotel={setSelectedHotelId}
                  onSelectCourse={(courseId) => {
                    setSelectedId(courseId)
                    setDetailTab('place')
                    setSelectedHotelId(null)
                  }}
                />
              </div>
            </div>
          ) : null}

          {/* Desktop side list — overlay panel so the map stays full-bleed */}
          <aside
            className={cx(
              'pointer-events-none absolute bottom-3 right-3 top-3 z-30 hidden lg:flex',
              listCollapsed ? 'w-auto' : 'w-[340px]'
            )}
            aria-label="Places list"
          >
            <div className="pointer-events-auto flex h-full w-full flex-col">
              <button
                type="button"
                className="mb-2 ml-auto inline-flex min-h-10 items-center rounded-full bg-white/95 px-3 font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.1em] text-gs-dark shadow ring-1 ring-gs-dark/10 backdrop-blur-sm"
                onClick={() => setListCollapsed((v) => !v)}
                aria-expanded={!listCollapsed}
              >
                {listCollapsed ? `Show list (${listPlaces.length})` : 'Hide list'}
              </button>
              {!listCollapsed ? (
                <div className="flex min-h-0 flex-1 flex-col rounded-2xl bg-white/95 p-2.5 shadow-[0_16px_40px_rgba(6,32,22,0.14)] ring-1 ring-gs-dark/10 backdrop-blur-md">
                  <p className="mb-2 px-1 font-ge text-sm font-semibold text-ge-gray500">
                    {listPlaces.length} place{listPlaces.length === 1 ? '' : 's'}
                  </p>
                  <div
                    ref={listRef}
                    className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain pr-0.5"
                  >
                    {listPlaces.map((place) => (
                      <div
                        key={place.id}
                        onMouseEnter={() => setHoveredId(place.id)}
                        onMouseLeave={() => setHoveredId((id) => (id === place.id ? null : id))}
                      >
                        <PlaceCard
                          place={place}
                          active={place.id === selectedId || place.id === hoveredId}
                          onSelect={() => selectPlace(place.id)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </aside>

          {/* Mobile bottom sheet — starts collapsed */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 lg:hidden">
            <div className="pointer-events-auto">
              <button
                type="button"
                className="mx-3 mb-2 flex min-h-11 w-[calc(100%-1.5rem)] items-center justify-between rounded-full bg-white/95 px-4 font-ge text-sm font-bold text-gs-dark shadow-[0_8px_24px_rgba(6,32,22,0.14)] ring-1 ring-gs-dark/10 backdrop-blur-sm"
                onClick={() => setSheetOpen((open) => !open)}
                aria-expanded={sheetOpen}
                aria-controls="trip-map-mobile-sheet"
              >
                <span>{sheetOpen ? 'Hide places' : `Browse ${listPlaces.length} places`}</span>
                <span aria-hidden className="text-brand-700">
                  {sheetOpen ? '−' : '+'}
                </span>
              </button>
              {sheetOpen ? (
                <div
                  id="trip-map-mobile-sheet"
                  className="max-h-[min(38vh,280px)] space-y-2 overflow-y-auto overscroll-contain rounded-t-[1.25rem] bg-[#f7f3ea]/97 px-3 pb-3 pt-2 shadow-[0_-12px_40px_rgba(6,32,22,0.18)] ring-1 ring-gs-dark/8 backdrop-blur-md"
                >
                  <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-gs-dark/15" aria-hidden />
                  {listPlaces.map((place) => (
                    <PlaceCard
                      key={place.id}
                      place={place}
                      active={place.id === selectedId}
                      onSelect={() => selectPlace(place.id)}
                      compact
                    />
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {!fullscreen ? (
          <p className="mt-3 font-ge text-xs leading-5 text-ge-gray500">
            Distances are approx. straight-line kilometres from Málaga Airport — not live traffic or drive times.
          </p>
        ) : null}
      </div>
    </section>
  )
}
