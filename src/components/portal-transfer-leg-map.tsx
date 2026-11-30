import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import type { Map as LeafletMap } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { attachLeafletScrollGuard, type LeafletScrollGuardHandle } from '../lib/leaflet-scroll-guard'
import {
  curvedLatLngs,
  GSOL_LIGHT_GRAY_TILE_ATTR,
  GSOL_LIGHT_GRAY_TILE_URL,
  GSOL_ROUTE_COLOR_AIRPORT
} from '../lib/map-simple-route'
import { cx } from '../lib/utils'
import { MapTapToActivate } from './map-tap-to-activate'

export type PortalTransferLegMapProps = {
  readonly pickupLat: number
  readonly pickupLng: number
  readonly dropoffLat: number
  readonly dropoffLng: number
  readonly pickupLabel: string
  readonly dropoffLabel: string
  readonly className?: string
}

function makeDot(color: string) {
  return L.divIcon({
    className: 'gsol-transfer-leg-dot',
    html: `<div style="width:12px;height:12px;border-radius:999px;background:${color};border:2px solid #fff;box-shadow:0 2px 6px rgba(6,32,22,0.2)"></div>`,
    iconSize: [12, 12],
    iconAnchor: [6, 6]
  })
}

/** Two-point transfer route map for expanded planner rows. */
export function PortalTransferLegMap({
  pickupLat,
  pickupLng,
  dropoffLat,
  dropoffLng,
  pickupLabel,
  dropoffLabel,
  className
}: PortalTransferLegMapProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const scrollGuardRef = useRef<LeafletScrollGuardHandle | null>(null)
  const [interactive, setInteractive] = useState(false)
  const [ready, setReady] = useState(false)

  const from = useMemo(() => ({ lat: pickupLat, lng: pickupLng }), [pickupLat, pickupLng])
  const to = useMemo(() => ({ lat: dropoffLat, lng: dropoffLng }), [dropoffLat, dropoffLng])

  useEffect(() => {
    if (!hostRef.current || mapRef.current) return
    const map = L.map(hostRef.current, {
      center: [(pickupLat + dropoffLat) / 2, (pickupLng + dropoffLng) / 2],
      zoom: 10,
      scrollWheelZoom: false,
      zoomControl: true,
      attributionControl: false,
      dragging: false,
      touchZoom: false,
      doubleClickZoom: false
    })
    L.tileLayer(GSOL_LIGHT_GRAY_TILE_URL, {
      attribution: GSOL_LIGHT_GRAY_TILE_ATTR,
      maxZoom: 16
    }).addTo(map)
    mapRef.current = map
    scrollGuardRef.current = attachLeafletScrollGuard(map, hostRef.current)
    setReady(true)
    return () => {
      scrollGuardRef.current?.destroy()
      scrollGuardRef.current = null
      map.remove()
      mapRef.current = null
      setReady(false)
    }
  }, [dropoffLat, dropoffLng, pickupLat, pickupLng])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    map.eachLayer((layer) => {
      if (layer instanceof L.TileLayer) return
      map.removeLayer(layer)
    })
    L.marker([from.lat, from.lng], { icon: makeDot('#0b3b2c'), title: pickupLabel }).addTo(map)
    L.marker([to.lat, to.lng], { icon: makeDot('#c9a227'), title: dropoffLabel }).addTo(map)
    L.polyline(curvedLatLngs(from, to), {
      color: GSOL_ROUTE_COLOR_AIRPORT,
      weight: 3,
      opacity: 0.85
    }).addTo(map)
    try {
      map.fitBounds(
        L.latLngBounds([
          [from.lat, from.lng],
          [to.lat, to.lng]
        ]),
        { padding: [28, 28], maxZoom: 12 }
      )
    } catch {
      /* ignore */
    }
    window.setTimeout(() => map.invalidateSize(), 60)
  }, [dropoffLabel, from, pickupLabel, ready, to])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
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
  }, [interactive, ready])

  return (
    <div className={cx('overflow-hidden rounded-xl border border-forest-100 bg-[#eef2ef]', className)}>
      <MapTapToActivate
        active={interactive}
        className="relative h-[200px] w-full sm:h-[220px]"
        label="Tap to use the map"
        onActivate={() => setInteractive(true)}
      >
        <div
          ref={hostRef}
          aria-label={`Route from ${pickupLabel} to ${dropoffLabel}`}
          className="h-full w-full"
          role="img"
        />
      </MapTapToActivate>
    </div>
  )
}