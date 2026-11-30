import L from 'leaflet'
import type { DivIcon, Map as LeafletMap, Marker } from 'leaflet'
import { MALAGA_AIRPORT_PIN } from './unique-map-hotels'

export { MALAGA_AIRPORT_PIN }

export const MALAGA_AIRPORT_LABEL = MALAGA_AIRPORT_PIN.name

/** Branded AGP plane pin — always drawn outside clusters. */
export function makeMalagaAirportPlaneIcon(selected = false): DivIcon {
  const size = selected ? 46 : 40
  const label = MALAGA_AIRPORT_LABEL
  const ring = selected
    ? 'box-shadow:0 0 0 3px rgba(212,168,67,0.95),0 8px 18px rgba(6,32,22,0.3);'
    : 'box-shadow:0 6px 16px rgba(6,32,22,0.28);'
  const html = `
    <div class="gsol-agp-marker" style="display:flex;flex-direction:column;align-items:center;gap:4px;pointer-events:none;">
      <div style="width:${size}px;height:${size}px;border-radius:999px;background:linear-gradient(145deg,#0b4d3b,#136047);border:2px solid #d4a843;display:flex;align-items:center;justify-content:center;${ring}" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5L21 16Z" fill="#f7f3ea"/>
        </svg>
      </div>
      <span style="max-width:9.5rem;padding:0.2rem 0.45rem;border-radius:999px;background:rgba(255,253,248,0.96);border:1px solid rgba(11,61,44,0.16);color:#062016;font:700 0.62rem/1.15 system-ui,sans-serif;letter-spacing:0.02em;text-align:center;white-space:nowrap;box-shadow:0 4px 12px rgba(6,32,22,0.12);">${label}</span>
    </div>
  `
  return L.divIcon({
    className: 'gsol-agp-map-pin',
    html,
    iconSize: [size, size + 22],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2]
  })
}

export type EnsureMalagaAirportMarkerOptions = {
  readonly selected?: boolean
  readonly interactive?: boolean
  readonly onClick?: () => void
  /** Leaflet pane name when a custom pane is used. */
  readonly pane?: string
  readonly zIndexOffset?: number
}

/**
 * Ensure a permanent, non-clustered Málaga Airport (AGP) plane marker is on the map.
 * Safe to call on every marker rebuild — reuses `markerRef.current` when present.
 */
export function ensureMalagaAirportMarker(
  map: LeafletMap,
  markerRef: { current: Marker | null },
  options: EnsureMalagaAirportMarkerOptions = {}
): Marker {
  const {
    selected = false,
    interactive = true,
    onClick,
    pane,
    zIndexOffset = 900
  } = options

  const icon = makeMalagaAirportPlaneIcon(selected)
  const latLng: [number, number] = [MALAGA_AIRPORT_PIN.lat, MALAGA_AIRPORT_PIN.lng]

  if (markerRef.current) {
    markerRef.current.setLatLng(latLng)
    markerRef.current.setIcon(icon)
    markerRef.current.setZIndexOffset(zIndexOffset)
    markerRef.current.off('click')
    if (onClick) {
      markerRef.current.on('click', onClick)
    }
    if (!map.hasLayer(markerRef.current)) {
      markerRef.current.addTo(map)
    }
    return markerRef.current
  }

  const marker = L.marker(latLng, {
    icon,
    title: MALAGA_AIRPORT_LABEL,
    keyboard: interactive,
    interactive,
    riseOnHover: true,
    zIndexOffset,
    ...(pane ? { pane } : {})
  }).addTo(map)

  if (onClick) {
    marker.on('click', onClick)
  }

  markerRef.current = marker
  return marker
}

export function removeMalagaAirportMarker(
  map: LeafletMap | null,
  markerRef: { current: Marker | null }
) {
  if (markerRef.current) {
    if (map?.hasLayer(markerRef.current)) {
      map.removeLayer(markerRef.current)
    } else {
      markerRef.current.remove()
    }
    markerRef.current = null
  }
}
