"use client"
import { useEffect, useEffectEvent, useRef, useState } from "react"
import type { Map as LeafletMap, Marker } from "leaflet"
import { compact } from "@/lib/utils"
import "leaflet/dist/leaflet.css"

type Pin = { latitude: number; longitude: number; title: string; price?: number; slug?: string }
export type Coordinates = Pick<Pin, "latitude" | "longitude">
export function LocationMap({
  places,
  label = "Property locations",
  onPick,
  selection,
}: {
  places: Pin[]
  label?: string
  onPick?: (point: Coordinates) => void
  selection?: Coordinates
}) {
  const editing = !!onPick
  const picked = useEffectEvent((point: Coordinates) => onPick?.(point))
  const editRef = useRef<{ map: LeafletMap; marker: Marker } | null>(null)
  const lat = selection?.latitude,
    lng = selection?.longitude
  useEffect(() => {
    if (!editRef.current || lat === undefined || lng === undefined) return
    const { marker, map } = editRef.current
    const current = marker.getLatLng().wrap()
    if (Math.abs(current.lat - lat) < 0.000001 && Math.abs(current.lng - lng) < 0.000001) return
    marker.setLatLng([lat, lng])
    map.panInside([lat, lng], { padding: [40, 40], animate: false })
  }, [lat, lng])
  const container = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const items = JSON.stringify(
    places.map(({ latitude, longitude, title, price, slug }) => ({
      latitude,
      longitude,
      title,
      price,
      slug,
    })),
  )
  useEffect(() => {
    let map: LeafletMap | undefined,
      cancelled = false
    const pins = JSON.parse(items) as Pin[]
    async function init() {
      const L = await import("leaflet")
      if (cancelled || !container.current || !pins.length) return
      map = L.map(container.current, { scrollWheelZoom: false })
      const key = process.env.NEXT_PUBLIC_MAPTILER_KEY
      const layer = L.tileLayer(
        key
          ? "https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=" + encodeURIComponent(key)
          : "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          attribution:
            (key ? '<a href="https://www.maptiler.com/copyright/" target="_blank">© MapTiler</a> · ' : "") +
            '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
          maxZoom: 19,
        },
      ).addTo(map)
      let loaded = 0
      layer.on("tileload", () => {
        loaded++
        setFailed(false)
      })
      layer.on("tileerror", () => {
        if (!loaded) setFailed(true)
      })
      const activeMap = map
      if (editing) {
        const { latitude, longitude } = pins[0]
        activeMap.setView([latitude, longitude], 13)
        const icon = L.divIcon({ className: "editable-pin", iconSize: [30, 30], iconAnchor: [15, 28] })
        const marker = L.marker([latitude, longitude], {
          icon,
          draggable: true,
          title: "Drag to set the location",
        }).addTo(activeMap)
        editRef.current = { map: activeMap, marker }
        marker.getElement()?.setAttribute("aria-label", "Location pin")
        function position(value: ReturnType<typeof L.latLng>) {
          const { lat, lng } = value.wrap()
          marker.setLatLng(value)
          picked({ latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)) })
        }
        activeMap.on("click", (e) => position(e.latlng))
        marker.on("dragend", () => position(marker.getLatLng()))
        return
      }
      const markers = L.layerGroup().addTo(activeMap)
      const bounds = L.latLngBounds(pins.map((pin) => L.latLng(pin.latitude, pin.longitude)))
      activeMap.fitBounds(bounds, { padding: [45, 45], maxZoom: pins.length > 1 ? 15 : 16 })
      function draw() {
        markers.clearLayers()
        const groups: { point: ReturnType<typeof L.latLng>; items: Pin[] }[] = []
        const zoom = activeMap.getZoom()
        for (const pin of pins) {
          const position = L.latLng(pin.latitude, pin.longitude)
          const pixel = activeMap.project(position, zoom)
          const group = groups.find((g) => {
            const delta = activeMap.project(g.point, zoom).subtract(pixel)
            return Math.abs(delta.x) < 85 && Math.abs(delta.y) < 41
          })
          if (group) group.items.push(pin)
          else groups.push({ point: position, items: [pin] })
        }
        for (const group of groups) {
          const [first] = group.items
          const count = group.items.length,
            cluster = count > 1
          const bubble = document.createElement("div")
          bubble.className = "map-bubble" + (cluster ? " map-group" : "")
          bubble.textContent = cluster ? String(count) : first.price ? compact(first.price) : "●"
          const title = cluster ? count + " properties. Zoom in for details." : first.title
          const icon = L.divIcon({
            className: "map-marker",
            html: bubble,
            iconSize: cluster ? [40, 40] : [74, 30],
            iconAnchor: cluster ? [20, 20] : [37, 27],
          })
          const marker = L.marker(group.point, { title, icon }).addTo(markers)
          marker.getElement()?.setAttribute("aria-label", title)
          const area = L.latLngBounds(group.items.map((pin) => L.latLng(pin.latitude, pin.longitude)))
          if (cluster && zoom < 18 && !area.getNorthEast().equals(area.getSouthWest())) {
            marker.on("click", () => activeMap.fitBounds(area, { padding: [55, 55], maxZoom: 18 }))
            continue
          }
          const content = document.createElement("div")
          content.className = "map-popup"
          for (const pin of group.items) {
            const item = document.createElement("div")
            const name = document.createElement("strong")
            name.textContent = pin.title
            item.append(name)
            if (pin.slug) {
              const link = document.createElement("a")
              link.href = "/properties/" + encodeURIComponent(pin.slug)
              link.textContent = "View details →"
              item.append(document.createElement("br"), link)
            }
            content.append(item)
          }
          marker.bindPopup(content)
        }
      }
      activeMap.on("zoomend", draw)
      draw()
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        void init().catch(() => {
          if (!cancelled) setFailed(true)
        })
      },
      { rootMargin: "200px" },
    )
    if (container.current) observer.observe(container.current)
    return () => {
      cancelled = true
      editRef.current = null
      observer.disconnect()
      map?.remove()
    }
  }, [items, editing])
  return (
    <div className={editing ? "map-shell picking-pin" : "map-shell"}>
      <div ref={container} className="leaflet-map" role="region" aria-label={label} />
      {failed && (
        <p className="map-notice">
          Map tiles are unavailable. Check your connection or use the address shown.
        </p>
      )}
    </div>
  )
}
