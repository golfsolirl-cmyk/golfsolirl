import type * as Leaflet from 'leaflet'

declare module 'leaflet' {
  interface MarkerCluster extends Leaflet.Marker {
    getChildCount(): number
    getAllChildMarkers(): Leaflet.Marker[]
    zoomToBounds(options?: Leaflet.FitBoundsOptions): void
  }

  interface MarkerClusterGroupOptions extends Leaflet.LayerOptions {
    showCoverageOnHover?: boolean
    maxClusterRadius?: number | ((zoom: number) => number)
    spiderfyOnMaxZoom?: boolean
    disableClusteringAtZoom?: number
    iconCreateFunction?: (cluster: MarkerCluster) => Leaflet.Icon | Leaflet.DivIcon
  }

  class MarkerClusterGroup extends Leaflet.FeatureGroup {
    constructor(options?: MarkerClusterGroupOptions)
    clearLayers(): this
    addLayer(layer: Leaflet.Layer): this
    removeLayer(layer: Leaflet.Layer): this
    zoomToShowLayer(layer: Leaflet.Layer, callback?: () => void): void
  }

  function markerClusterGroup(options?: MarkerClusterGroupOptions): MarkerClusterGroup
}

declare module 'leaflet.markercluster' {
  import 'leaflet'
}
