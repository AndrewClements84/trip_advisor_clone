import { useEffect, useRef, useState } from 'react'
import * as L from 'leaflet'
import { CircleAlert, MapPin, Minus, Plus, Search } from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import type { Destination, Place, Point } from './model.ts'

type Props = {
  destination: Destination
  places: Place[]
  selected: Place | undefined
  onSelect: (place: Place) => void
  onSearch: (point: Point) => void
  searching: boolean
}

function wrappedPoint(map: L.Map): Point {
  const { lat, lng } = map.wrapLatLng(map.getCenter())
  return { lat: Math.max(-85, Math.min(85, lat)), lng }
}

export default function ExploreMap({ destination, places, selected, onSelect, onSearch, searching }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map>(null)
  const tiles = useRef<L.TileLayer>(null)
  const markers = useRef<L.LayerGroup>(null)
  const pins = useRef(new Map<string, L.Marker>())
  const initialDestination = useRef(destination)
  const selectionCallback = useRef(onSelect)
  const [failed, setFailed] = useState(false)

  useEffect(() => { selectionCallback.current = onSelect }, [onSelect])

  useEffect(() => {
    if (!container.current) return
    const map = L.map(container.current, {
      zoomControl: false, scrollWheelZoom: false, minZoom: 3, maxZoom: 19,
      maxBounds: [[-85, -360], [85, 360]], maxBoundsViscosity: 0.85,
    }).setView(initialDestination.current, 14)
    const tileLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    })
    let hasTiles = false
    let errors = 0
    tileLayer.on('loading', () => { hasTiles = false; errors = 0 })
    tileLayer.on('tileload', () => { hasTiles = true; setFailed(false) })
    tileLayer.on('load', () => { if (!hasTiles && errors > 0) setFailed(true) })
    tileLayer.on('tileerror', () => { errors += 1 })
    tileLayer.addTo(map)
    mapRef.current = map
    tiles.current = tileLayer
    markers.current = L.layerGroup().addTo(map)

    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }))
    observer.observe(container.current)
    return () => {
      observer.disconnect()
      map.remove()
      mapRef.current = null
      markers.current = null
      tiles.current = null
    }
  }, [])

  useEffect(() => { mapRef.current?.setView(destination, 14) }, [destination])

  useEffect(() => {
    const group = markers.current
    if (!group) return
    group.clearLayers()
    pins.current.clear()
    for (const [index, place] of places.entries()) {
      const icon = L.divIcon({
        className: 'map-dot ' + place.category,
        html: String(index + 1),
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      })
      const pin = L.marker(place, { icon, title: place.name })
        .on('click', () => selectionCallback.current(place))
        .addTo(group)
      pins.current.set(place.id, pin)
    }
  }, [places])

  useEffect(() => {
    const map = mapRef.current
    for (const [id, pin] of pins.current) {
      const active = id === selected?.id
      pin.getElement()?.classList.toggle('selected', active)
      pin.setZIndexOffset(active ? 1000 : 0)
    }
    if (!selected || !map) return
    if (!map.getBounds().pad(-0.1).contains(selected)) map.panTo(selected)
  }, [places, selected])

  return (
    <section aria-labelledby="map-heading" className="map-panel">
      <div className="map-toolbar">
        <div className="flex min-w-0 items-center gap-3">
          <span className="map-symbol"><MapPin size={18} aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 id="map-heading" className="truncate text-base font-bold">{destination.name} map</h2>
            <p className="muted text-xs">Pan to explore another area</p>
          </div>
        </div>
        <button type="button" className="small-button area-button" disabled={searching}
          onClick={() => { if (mapRef.current) onSearch(wrappedPoint(mapRef.current)) }}>
          <Search size={15} aria-hidden="true" /> Search this area
        </button>
      </div>
      <div className="map-frame">
        <div className="map-view" ref={container} aria-label={'Interactive map of ' + destination.name} />
        <div className="zoom-controls">
          <button type="button" aria-label="Zoom in" onClick={() => mapRef.current?.zoomIn()}><Plus size={19} /></button>
          <button type="button" aria-label="Zoom out" onClick={() => mapRef.current?.zoomOut()}><Minus size={19} /></button>
        </div>
        {failed && (
          <div role="status" className="map-error">
            <CircleAlert size={16} aria-hidden="true" />
            <span>Map tiles couldn’t load.</span>
            <button type="button" onClick={() => { setFailed(false); tiles.current?.redraw() }}>Retry map</button>
          </div>
        )}
      </div>
    </section>
  )
}
