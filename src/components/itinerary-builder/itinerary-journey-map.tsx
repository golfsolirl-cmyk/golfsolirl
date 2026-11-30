import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import type { Map as LeafletMap, Marker, Polyline } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { MapTapToActivate } from '../map-tap-to-activate'
import {
  buildItineraryJourney,
  JOURNEY_DRIVE_NOTE,
  type JourneyDayView,
  type JourneyLeg,
  type JourneyPlace
} from '../../lib/itinerary-builder/journey'
import type { ItineraryDay, ItineraryPlan } from '../../lib/itinerary-builder/types'
import { attachLeafletScrollGuard, type LeafletScrollGuardHandle } from '../../lib/leaflet-scroll-guard'
import {
  ensureMalagaAirportMarker,
  removeMalagaAirportMarker
} from '../../lib/malaga-airport-map-marker'
import {
  curvedLatLngs,
  GSOL_LIGHT_GRAY_TILE_ATTR,
  GSOL_LIGHT_GRAY_TILE_URL,
  GSOL_ROUTE_COLOR_AIRPORT,
  GSOL_ROUTE_COLOR_COURSE
} from '../../lib/map-simple-route'
import { withPreferredFirstName } from '../../lib/preferred-first-name'
import { cx } from '../../lib/utils'

type ViewMode = 'day' | 'whole'

type ItineraryJourneyMapProps = {
  readonly plan: ItineraryPlan
  readonly days?: readonly ItineraryDay[]
  readonly firstName?: string | null
  readonly className?: string
}

function makeSimplePin(kind: JourneyPlace['kind'], label: string): L.DivIcon {
  const fill = kind === 'course' ? '#d4a843' : '#0b3b2c'
  const safe = label.replace(/[<>&"]/g, '')
  const html = `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;pointer-events:none;">
    <div style="width:28px;height:28px;border-radius:999px;background:${fill};border:2px solid #fff;box-shadow:0 4px 12px rgba(6,32,22,0.22);"></div>
    <span style="max-width:9rem;padding:0.15rem 0.4rem;border-radius:999px;background:rgba(255,253,248,0.96);border:1px solid rgba(11,61,44,0.14);color:#062016;font:700 0.62rem/1.15 system-ui,sans-serif;text-align:center;white-space:nowrap;box-shadow:0 3px 10px rgba(6,32,22,0.1);">${safe}</span>
  </div>`
  return L.divIcon({
    className: 'gsol-journey-pin',
    html,
    iconSize: [28, 46],
    iconAnchor: [14, 14]
  })
}

function legHasCoords(leg: JourneyLeg): boolean {
  return (
    leg.from.lat != null &&
    leg.from.lng != null &&
    leg.to.lat != null &&
    leg.to.lng != null
  )
}

function uniqueMappedPlaces(legs: readonly JourneyLeg[]): JourneyPlace[] {
  const out: JourneyPlace[] = []
  const seen = new Set<string>()
  for (const leg of legs) {
    for (const p of [leg.from, leg.to]) {
      if (p.lat == null || p.lng == null) continue
      const key = `${p.kind}:${p.lat.toFixed(4)},${p.lng.toFixed(4)}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push(p)
    }
  }
  return out
}

function routeColorForLeg(leg: JourneyLeg): string {
  if (leg.from.kind === 'airport' || leg.to.kind === 'airport') return GSOL_ROUTE_COLOR_AIRPORT
  return GSOL_ROUTE_COLOR_COURSE
}

/**
 * Simple day-by-day journey map: one day at a time, big Prev/Next, plain English.
 * Reuses quote-form mini-map tiles, AGP plane marker, and curved route helper.
 */
export function ItineraryJourneyMap({
  plan,
  days: daysProp,
  firstName = null,
  className
}: ItineraryJourneyMapProps) {
  const journey = useMemo(
    () => buildItineraryJourney(plan, daysProp),
    [plan, daysProp]
  )

  const [mode, setMode] = useState<ViewMode>('day')
  const [dayPos, setDayPos] = useState(0)
  const [interactive, setInteractive] = useState(false)
  const mapEl = useRef<HTMLDivElement | null>(null)
  const mapInst = useRef<LeafletMap | null>(null)
  const airportRef = useRef<Marker | null>(null)
  const scrollGuardRef = useRef<LeafletScrollGuardHandle | null>(null)
  const layerRefs = useRef<{ markers: Marker[]; lines: Polyline[] }>({
    markers: [],
    lines: []
  })

  const safeDayPos = Math.min(Math.max(0, dayPos), Math.max(0, journey.length - 1))
  const activeDay: JourneyDayView | null = journey[safeDayPos] ?? null

  const visibleLegs = useMemo(() => {
    if (mode === 'whole') return journey.flatMap((d) => d.legs)
    return activeDay?.legs ?? []
  }, [mode, journey, activeDay])

  const title = withPreferredFirstName(
    firstName,
    (name) => `${name}, your trip on the map`,
    'Your trip on the map'
  )

  useEffect(() => {
    if (!mapEl.current || mapInst.current) return
    const map = L.map(mapEl.current, {
      scrollWheelZoom: false,
      zoomControl: true,
      attributionControl: true,
      dragging: false,
      touchZoom: false,
      doubleClickZoom: false
    }).setView([36.55, -4.85], 9)
    L.tileLayer(GSOL_LIGHT_GRAY_TILE_URL, {
      attribution: GSOL_LIGHT_GRAY_TILE_ATTR,
      maxZoom: 16
    }).addTo(map)
    mapInst.current = map
    scrollGuardRef.current = attachLeafletScrollGuard(map, mapEl.current)
    return () => {
      scrollGuardRef.current?.destroy()
      scrollGuardRef.current = null
      removeMalagaAirportMarker(map, airportRef)
      map.remove()
      mapInst.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapInst.current
    if (!map) return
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
  }, [interactive])

  useEffect(() => {
    const map = mapInst.current
    if (!map) return

    for (const m of layerRefs.current.markers) map.removeLayer(m)
    for (const line of layerRefs.current.lines) map.removeLayer(line)
    layerRefs.current = { markers: [], lines: [] }

    const places = uniqueMappedPlaces(visibleLegs)
    const needsAgp = places.some((p) => p.kind === 'airport')
    if (needsAgp) {
      ensureMalagaAirportMarker(map, airportRef, { interactive: false, zIndexOffset: 900 })
    } else {
      removeMalagaAirportMarker(map, airportRef)
    }

    for (const place of places) {
      if (place.kind === 'airport') continue
      if (place.lat == null || place.lng == null) continue
      const marker = L.marker([place.lat, place.lng], {
        icon: makeSimplePin(place.kind, place.shortLabel),
        keyboard: false,
        zIndexOffset: 400
      }).addTo(map)
      layerRefs.current.markers.push(marker)
    }

    const boundsPts: [number, number][] = []
    for (const leg of visibleLegs) {
      if (!legHasCoords(leg)) continue
      const from = { lat: leg.from.lat!, lng: leg.from.lng! }
      const to = { lat: leg.to.lat!, lng: leg.to.lng! }
      const line = L.polyline(curvedLatLngs(from, to), {
        color: routeColorForLeg(leg),
        weight: mode === 'whole' ? 3 : 5,
        opacity: 0.85,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(map)
      layerRefs.current.lines.push(line)
      boundsPts.push([from.lat, from.lng], [to.lat, to.lng])
    }

    if (boundsPts.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPts), {
        padding: [36, 36],
        maxZoom: 12,
        animate: true
      })
    } else if (places.length === 1 && places[0]!.lat != null) {
      map.setView([places[0]!.lat!, places[0]!.lng!], 11, { animate: true })
    } else {
      map.setView([36.55, -4.85], 9, { animate: true })
    }

    window.setTimeout(() => map.invalidateSize(), 80)
  }, [visibleLegs, mode])

  if (journey.length === 0) return null

  const unmapped =
    mode === 'day'
      ? (activeDay?.unmappedLabels ?? [])
      : [...new Set(journey.flatMap((d) => d.unmappedLabels))]

  const detailLeg =
    mode === 'day'
      ? (activeDay?.legs.find((l) => l.to.kind === 'course') ?? activeDay?.legs[0] ?? null)
      : null

  return (
    <section
      className={cx(
        'ib-journey-map overflow-hidden rounded-[1.5rem] border border-gs-green/15 bg-white shadow-[0_14px_36px_rgba(6,59,42,0.07)]',
        className
      )}
      aria-label={title}
    >
      <div className="space-y-3 px-4 pb-2 pt-4 sm:px-5 sm:pt-5">
        <p className="font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.14em] text-gs-green">
          {title}
        </p>

        {mode === 'day' && activeDay ? (
          <>
            <p className="font-ge text-xl font-extrabold leading-snug text-gs-dark sm:text-2xl">
              {activeDay.headline}
            </p>
            <p className="font-ge text-sm text-ge-gray600">
              Day {activeDay.dayIndex} of {journey.length}
              {activeDay.dateLabel ? ` · ${activeDay.dateLabel}` : ''}
              {activeDay.teeHint ? ` · ${activeDay.teeHint}` : ''}
            </p>
          </>
        ) : (
          <p className="font-ge text-xl font-extrabold leading-snug text-gs-dark sm:text-2xl">
            Whole trip — every transfer day
          </p>
        )}
      </div>

      <MapTapToActivate
        className="mx-3 overflow-hidden rounded-2xl sm:mx-4"
        label="Tap to use the map"
        active={interactive}
        onActivate={() => setInteractive(true)}
      >
        <div
          ref={mapEl}
          className="h-[240px] w-full bg-[#e8efe9] sm:h-[300px]"
          role="img"
          aria-label={
            mode === 'day' && activeDay
              ? activeDay.headline
              : 'Map of the whole trip'
          }
        />
      </MapTapToActivate>

      <div className="space-y-3 px-4 py-4 sm:px-5">
        {detailLeg ? (
          <div className="rounded-2xl border border-gs-green/12 bg-[#f7faf8] px-4 py-3">
            <p className="font-ge text-[0.95rem] font-bold text-gs-dark">{detailLeg.plainLabel}</p>
            <dl className="mt-2 grid gap-1.5 font-ge text-sm text-ge-gray600 sm:grid-cols-2">
              <div>
                <dt className="text-[0.68rem] font-bold uppercase tracking-[0.1em] text-ge-gray500">
                  From
                </dt>
                <dd className="font-semibold text-gs-dark">{detailLeg.from.name}</dd>
              </div>
              <div>
                <dt className="text-[0.68rem] font-bold uppercase tracking-[0.1em] text-ge-gray500">
                  To
                </dt>
                <dd className="font-semibold text-gs-dark">{detailLeg.to.name}</dd>
              </div>
              {activeDay?.dateLabel ? (
                <div>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-[0.1em] text-ge-gray500">
                    Date
                  </dt>
                  <dd className="font-semibold text-gs-dark">{activeDay.dateLabel}</dd>
                </div>
              ) : null}
              {detailLeg.drive ? (
                <div>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-[0.1em] text-ge-gray500">
                    About
                  </dt>
                  <dd className="font-semibold text-gs-dark">
                    {detailLeg.drive.minutes} min · {detailLeg.drive.roadKm} km
                  </dd>
                </div>
              ) : null}
              {detailLeg.courseName ? (
                <div className="sm:col-span-2">
                  <dt className="text-[0.68rem] font-bold uppercase tracking-[0.1em] text-ge-gray500">
                    Course
                  </dt>
                  <dd className="font-semibold text-gs-dark">{detailLeg.courseName}</dd>
                </div>
              ) : null}
            </dl>
          </div>
        ) : null}

        {mode === 'day' && activeDay && activeDay.legs.length > 1 ? (
          <ul className="space-y-1.5">
            {activeDay.legs.map((leg) => (
              <li key={leg.id} className="font-ge text-sm text-gs-dark">
                {leg.plainLabel}
              </li>
            ))}
          </ul>
        ) : null}

        {unmapped.length > 0 ? (
          <ul className="space-y-1.5 rounded-xl border border-dashed border-gs-green/25 bg-[#faf8f4] px-3 py-2.5">
            {unmapped.map((label) => (
              <li key={label} className="font-ge text-sm text-ge-gray600">
                {label} — on the list, pin coming once the place is set
              </li>
            ))}
          </ul>
        ) : null}

        {mode === 'day' ? (
          <div className="flex gap-2">
            <button
              type="button"
              disabled={safeDayPos <= 0}
              onClick={() => setDayPos((p) => Math.max(0, p - 1))}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-1 rounded-full border-2 border-gs-green/25 bg-white px-3 font-ge text-[0.78rem] font-extrabold uppercase tracking-[0.08em] text-gs-green disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden />
              Previous day
            </button>
            <button
              type="button"
              disabled={safeDayPos >= journey.length - 1}
              onClick={() => setDayPos((p) => Math.min(journey.length - 1, p + 1))}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-1 rounded-full bg-gs-green px-3 font-ge text-[0.78rem] font-extrabold uppercase tracking-[0.08em] text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next day
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setMode('day')}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-gs-green px-4 font-ge text-[0.78rem] font-extrabold uppercase tracking-[0.1em] text-white"
          >
            Back to one day at a time
          </button>
        )}

        {mode === 'day' ? (
          <button
            type="button"
            onClick={() => setMode('whole')}
            className="w-full font-ge text-sm font-semibold text-gs-green underline decoration-gs-green/40 underline-offset-4"
          >
            See whole trip
          </button>
        ) : null}

        <p className="font-ge text-[0.72rem] text-ge-gray500">{JOURNEY_DRIVE_NOTE}</p>
      </div>
    </section>
  )
}
