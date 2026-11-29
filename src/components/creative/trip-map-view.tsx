import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import type { Map as LeafletMap, Marker } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import { MapTapToActivate } from '../map-tap-to-activate'
import { attachLeafletScrollGuard, type LeafletScrollGuardHandle } from '../../lib/leaflet-scroll-guard'
import {
  buildTripMapPlaces,
  filterTripMapPlaces,
  TRIP_MAP_BOUNDS,
  type TripMapFilter,
  type TripMapPlace
} from '../../lib/trip-map-places'
import { cx } from '../../lib/utils'
import { GeButton } from '../../pages/golf-experience/components/ge-button'

const FILTERS: { id: TripMapFilter; label: string }[] = [
  { id: 'both', label: 'Both' },
  { id: 'courses', label: 'Courses' },
  { id: 'hotels', label: 'Hotels' }
]

function pinHtml(kind: TripMapPlace['kind'], selected: boolean): string {
  const size = selected ? 44 : 36
  const ring = selected ? 'box-shadow:0 0 0 3px rgba(212,168,67,0.95),0 8px 18px rgba(6,32,22,0.28);' : 'box-shadow:0 4px 12px rgba(6,32,22,0.22);'
  if (kind === 'course') {
    return `<div style="width:${size}px;height:${size}px;border-radius:999px;background:#d4a843;border:2px solid #fff;display:flex;align-items:center;justify-content:center;${ring}" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M6 22V3.5" stroke="#062016" stroke-width="2.2" stroke-linecap="round"/><path d="M7 4.2 18 8.2 7 12.2V4.2Z" fill="#062016"/></svg></div>`
  }
  if (kind === 'hotel') {
    return `<div style="width:${size}px;height:${size}px;border-radius:999px;background:#0b3b2c;border:2px solid #fff;display:flex;align-items:center;justify-content:center;${ring}" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M3 18V10.5A2.5 2.5 0 0 1 5.5 8H14v10" stroke="#f7f3ea" stroke-width="2" stroke-linecap="round"/><path d="M14 11h4.5A2.5 2.5 0 0 1 21 13.5V18" stroke="#f7f3ea" stroke-width="2" stroke-linecap="round"/><path d="M2 18h20" stroke="#f7f3ea" stroke-width="2" stroke-linecap="round"/><path d="M7 12h2M7 15h2" stroke="#f7f3ea" stroke-width="1.8" stroke-linecap="round"/></svg></div>`
  }
  return `<div style="width:${size}px;height:${size}px;border-radius:999px;background:#136047;border:2px solid #d4a843;display:flex;align-items:center;justify-content:center;${ring}" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M2.5 15.5 21 9.5l-2.2 6.2" stroke="#f7f3ea" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M10.2 12.8 7.5 19.2" stroke="#f7f3ea" stroke-width="2" stroke-linecap="round"/><path d="M14.8 11.2 17.2 17.5" stroke="#f7f3ea" stroke-width="2" stroke-linecap="round"/></svg></div>`
}

function makePin(kind: TripMapPlace['kind'], selected: boolean): L.DivIcon {
  const size = selected ? 44 : 36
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
        'overflow-hidden rounded-2xl bg-white transition ring-1',
        active ? 'ring-2 ring-brand-500 shadow-[0_12px_28px_rgba(6,32,22,0.12)]' : 'ring-gs-dark/8 hover:ring-gs-dark/16'
      )}
    >
      <button type="button" className="flex w-full min-h-11 gap-3 p-2.5 text-left" onClick={onSelect} aria-pressed={active}>
        <img
          src={place.photo}
          alt=""
          loading="lazy"
          decoding="async"
          className={cx('shrink-0 rounded-xl object-cover', compact ? 'h-14 w-14' : 'h-16 w-20')}
        />
        <span className="min-w-0 self-center">
          <span className="block truncate font-ge text-[0.95rem] font-extrabold text-gs-dark">{place.name}</span>
          <span className="mt-0.5 block truncate font-ge text-sm text-ge-gray600">{place.area}</span>
        </span>
      </button>
    </article>
  )
}

function SelectedDetail({
  place,
  onClose
}: {
  readonly place: TripMapPlace
  readonly onClose: () => void
}) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[0_18px_40px_rgba(6,32,22,0.16)] ring-1 ring-gs-dark/10">
      <div className="relative">
        <img
          src={place.photo}
          alt={place.photoAlt}
          className="h-28 w-full object-cover sm:h-32"
          loading="lazy"
        />
        <button
          type="button"
          className="absolute right-2.5 top-2.5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/95 font-ge text-lg text-gs-dark shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          aria-label="Close"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="p-3.5 sm:p-4">
        <p className="font-ge text-[0.62rem] font-extrabold uppercase tracking-[0.14em] text-brand-700">
          {place.kind === 'course' ? 'Course' : place.kind === 'hotel' ? 'Hotel' : 'Airport'}
        </p>
        <h3 className="mt-0.5 font-ge text-lg font-extrabold leading-snug text-gs-dark sm:text-xl">{place.name}</h3>
        <p className="mt-0.5 font-ge text-sm text-ge-gray600">{place.area}</p>
        {place.approxKmFromAgp != null ? (
          <p className="mt-2 font-ge text-sm text-gs-dark">
            Approx. {place.approxKmFromAgp} km from Málaga Airport
            <span className="text-ge-gray500"> · straight-line</span>
          </p>
        ) : (
          <p className="mt-2 font-ge text-sm text-gs-dark">Málaga Airport · Meet &amp; Greet by Irish drivers</p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <GeButton href={place.detailsHref} variant="outline-gs-green" size="sm">
            View details
          </GeButton>
          <GeButton href={place.quoteHref} variant="gs-green" size="sm">
            Add to my trip
          </GeButton>
        </div>
      </div>
    </div>
  )
}

/** Premium Costa corridor trip map — muted tiles, branded pins, synced list. */
export function TripMapView() {
  const allPlaces = useMemo(() => buildTripMapPlaces(), [])
  const mapRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<LeafletMap | null>(null)
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null)
  const markersRef = useRef<Record<string, Marker>>({})
  const scrollGuardRef = useRef<LeafletScrollGuardHandle | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)

  const [filter, setFilter] = useState<TripMapFilter>('both')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [mapInteractive, setMapInteractive] = useState(false)
  const [shouldMountMap, setShouldMountMap] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)

  const visible = useMemo(() => filterTripMapPlaces(allPlaces, filter), [allPlaces, filter])
  const selected = useMemo(
    () => (selectedId ? allPlaces.find((p) => p.id === selectedId) ?? null : null),
    [allPlaces, selectedId]
  )
  const listPlaces = useMemo(() => visible.filter((p) => p.kind !== 'airport'), [visible])

  const selectPlace = useCallback((id: string | null) => {
    setSelectedId(id)
    // On mobile the detail card and sheet share the map — close the sheet so the card reads cleanly.
    if (id) setSheetOpen(false)
  }, [])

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
      { rootMargin: '180px' }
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

    // CARTO free basemaps now require an API key. Esri Light Gray Canvas is muted and key-free.
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
      maxZoom: 16,
      className: 'gsol-trip-map-tiles'
    }).addTo(map)

    L.control.zoom({ position: 'topright' }).addTo(map)
    map.fitBounds(
      [
        [TRIP_MAP_BOUNDS[0][0], TRIP_MAP_BOUNDS[0][1]],
        [TRIP_MAP_BOUNDS[1][0], TRIP_MAP_BOUNDS[1][1]]
      ],
      { padding: [28, 28] }
    )

    const cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 48,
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
    const t = window.setTimeout(() => mapInstanceRef.current?.invalidateSize(), 120)
    return () => window.clearTimeout(t)
  }, [sheetOpen, selectedId])

  useEffect(() => {
    const map = mapInstanceRef.current
    const cluster = clusterRef.current
    if (!map || !cluster || !mapReady) return

    cluster.clearLayers()
    markersRef.current = {}

    for (const place of visible) {
      const isActive = place.id === selectedId || place.id === hoveredId
      const marker = L.marker([place.lat, place.lng], {
        icon: makePin(place.kind, isActive),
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
  }, [visible, mapReady, selectedId, hoveredId, selectPlace])

  useEffect(() => {
    if (!selectedId || !mapReady) return
    const map = mapInstanceRef.current
    const marker = markersRef.current[selectedId]
    const place = allPlaces.find((p) => p.id === selectedId)
    if (!map || !place) return
    map.panTo([place.lat, place.lng], { animate: true })
    if (marker && clusterRef.current) {
      clusterRef.current.zoomToShowLayer(marker, () => {
        /* pin revealed */
      })
    }
    const card = document.getElementById(`trip-map-card-${selectedId}`)
    card?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [selectedId, mapReady, allPlaces])

  return (
    <section id="trip-map" className="scroll-mt-28 border-t border-chrome-200/70 bg-cream/40 sm:scroll-mt-32" aria-label="Trip map">
      <div className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-brand-700">
              Trip map
            </p>
            <h2 className="mt-1.5 font-ge text-[1.4rem] font-extrabold text-gs-dark sm:text-[1.55rem]">
              Costa del Sol at a glance
            </h2>
          </div>
          <div
            className="flex max-w-full flex-nowrap gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Show on map"
          >
            {FILTERS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={cx(
                  'min-h-10 shrink-0 rounded-full px-3.5 font-ge text-[0.7rem] font-extrabold uppercase tracking-[0.1em] sm:px-4',
                  filter === id ? 'bg-gs-green text-white' : 'bg-white text-gs-dark ring-1 ring-gs-dark/10'
                )}
                aria-pressed={filter === id}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-ge text-[0.7rem] text-ge-gray600">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#d4a843]" aria-hidden /> Course
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0b3b2c]" aria-hidden /> Hotel
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full border border-[#d4a843] bg-[#136047]" aria-hidden /> Airport
          </span>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-stretch">
          <div className="relative min-h-[min(52vh,420px)] overflow-hidden rounded-[1.35rem] ring-1 ring-gs-dark/10 sm:min-h-[min(64vh,560px)] lg:min-h-[min(72vh,620px)]">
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
                  'pointer-events-auto absolute inset-x-3 z-[530] max-w-[22rem] sm:inset-x-auto sm:left-3 sm:right-auto',
                  sheetOpen ? 'bottom-[min(44vh,280px)] lg:bottom-3' : 'bottom-16 lg:bottom-3'
                )}
              >
                <SelectedDetail place={selected} onClose={() => selectPlace(null)} />
              </div>
            ) : null}

            {/* Mobile bottom sheet — above tap-to-activate overlay (z-500) */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[520] lg:hidden">
              <div className="pointer-events-auto mx-auto max-w-[1180px]">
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
                    className="max-h-[min(42vh,300px)] space-y-2 overflow-y-auto overscroll-contain rounded-t-[1.35rem] bg-[#f7f3ea]/97 px-3 pb-3 pt-2 shadow-[0_-12px_40px_rgba(6,32,22,0.18)] ring-1 ring-gs-dark/8 backdrop-blur-md"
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

          {/* Desktop side list */}
          <aside className="hidden lg:flex lg:flex-col" aria-label="Places list">
            <p className="mb-2 font-ge text-sm font-semibold text-ge-gray500">
              {listPlaces.length} place{listPlaces.length === 1 ? '' : 's'}
            </p>
            <div ref={listRef} className="flex max-h-[min(52vh,420px)] flex-col gap-2.5 overflow-y-auto overscroll-contain pr-1 sm:max-h-[min(64vh,560px)] lg:max-h-[min(72vh,620px)]">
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
          </aside>
        </div>

        <p className="mt-4 font-ge text-xs leading-5 text-ge-gray500">
          Distances are approx. straight-line kilometres from Málaga Airport — not live traffic or drive times.
        </p>
      </div>
    </section>
  )
}
