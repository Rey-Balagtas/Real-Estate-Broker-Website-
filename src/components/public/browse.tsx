"use client"
import { useReady } from "../ui/use-ready"
import Link from "next/link"
import { useState } from "react"
import { Grid2x2, List, Map as MapIcon, Search, SlidersHorizontal, X, ArrowRight, Trash2 } from "lucide-react"
import { propertyTypes, completions, purposes, furnishings, type Property } from "@/lib/domain"
import { initialFilters, filterHomes, orderings, type Filters } from "@/lib/search"
import { Button } from "../ui/button"
import { Modal } from "../ui/modal"
import { useSaved } from "./saved"
import { PropertyGrid } from "./card"
import { LocationMap } from "./map"
import { Photo } from "../ui/media"
import { place, money } from "@/lib/utils"

const labels: Record<keyof Filters, string> = {
  q: "Keyword",
  location: "Location",
  type: "Property type",
  purpose: "Listing type",
  min: "Min price (₱)",
  max: "Max price (₱)",
  completion: "Completion",
  province: "Province",
  city: "City or municipality",
  barangay: "Barangay",
  amenities: "Amenities",
  bedrooms: "Bedrooms",
  bathrooms: "Bathrooms",
  floor_area: "Min floor area (m²)",
  lot_area: "Min lot area (m²)",
  furnishing: "Furnishing",
  status: "Availability",
}
const views = [
  ["Grid", Grid2x2],
  ["List", List],
  ["Map", MapIcon],
] as const
const distinct = (items: string[]) => Array.from(new Set(items.filter(Boolean))).sort()
type Params = Record<string, string | undefined>
function readFilters(params: Params) {
  const filters = { ...initialFilters }
  for (const key of Object.keys(filters) as (keyof Filters)[])
    filters[key] = typeof params[key] === "string" ? params[key] || "" : ""
  return filters
}
function FilterMenu({
  homes,
  filters,
  change,
}: {
  homes: Property[]
  filters: Filters
  change: (changes: Partial<Filters>) => void
}) {
  const cities = homes.filter((p) => !filters.province || p.province === filters.province)
  const barangays = cities.filter((p) => !filters.city || p.city === filters.city)
  const amenities = distinct(homes.flatMap((p) => p.amenities))
  const active = filters.amenities.split("|").filter(Boolean)
  const dropdown = (key: keyof Filters, options: readonly string[]) => (
    <label className="field">
      {labels[key]}
      <select
        value={filters[key]}
        onChange={(e) =>
          change({
            [key]: e.target.value,
            ...(key === "province"
              ? { city: "", barangay: "", location: "" }
              : key === "city"
                ? { barangay: "", location: "" }
                : key === "barangay"
                  ? { location: "" }
                  : {}),
          })
        }
      >
        <option value="">Any</option>
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  )
  const input = (key: keyof Filters) => (
    <label className="field">
      {labels[key]}
      <input
        type="number"
        inputMode="numeric"
        min={0}
        value={filters[key]}
        onChange={(e) => change({ [key]: e.target.value })}
        placeholder="Any"
      />
    </label>
  )
  return (
    <div className="advanced-filters">
      <div className="filters-three">
        {dropdown("province", distinct(homes.map((p) => p.province)))}
        {dropdown("city", distinct(cities.map((p) => p.city)))}
        {dropdown("barangay", distinct(barangays.map((p) => p.barangay)))}
        {dropdown("type", propertyTypes)}
        {dropdown("purpose", purposes)}
        {dropdown("completion", completions)}
        {input("min")}
        {input("max")}
        {dropdown("status", distinct(homes.map((p) => p.status)))}
        {input("floor_area")}
        {input("lot_area")}
        {dropdown("furnishing", furnishings)}
      </div>
      {filters.max && +filters.max < +filters.min && (
        <p className="error-text">Maximum price is below the minimum.</p>
      )}
      <div className="room-filters">
        {(["bedrooms", "bathrooms"] as const).map((key) => (
          <fieldset key={key}>
            <legend>{labels[key]}</legend>
            <div className="segments">
              {["", "1", "2", "3", "4", "5"].map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={filters[key] === v}
                  onClick={() => change({ [key]: v })}
                >
                  {v ? v + "+" : "Any"}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <fieldset>
        <legend>Amenities</legend>
        <div className="amenities-checks">
          {amenities.map((a) => (
            <label className="check" key={a}>
              <input
                type="checkbox"
                checked={active.includes(a)}
                onChange={() =>
                  change({
                    amenities: (active.includes(a) ? active.filter((v) => v !== a) : [...active, a]).join(
                      "|",
                    ),
                  })
                }
              />
              {a}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  )
}
export function Browse({
  homes,
  params = {},
  favorites = false,
}: {
  homes: Property[]
  params?: Params
  favorites?: boolean
}) {
  const ready = useReady()
  const [filters, setFilters] = useState(() => readFilters(params))
  const [order, setOrder] = useState(params.sort || "Featured")
  const [view, setView] = useState(params.view || "Grid")
  const [advanced, setAdvanced] = useState(false)
  const [limit, setLimit] = useState(12)
  const { ids } = useSaved("favorites")
  const homesHere = favorites ? homes.filter((p) => ids.includes(p.id)) : homes
  const results = filterHomes(homesHere, filters, order)
  const locations = distinct(homes.flatMap((p) => [p.province, p.city, p.barangay]))
  const active = (Object.keys(filters) as (keyof Filters)[]).filter((k) => filters[k])
  function sync(f: Filters, sort: string, current: string) {
    const query = new URLSearchParams()
    Object.entries(f).forEach(([k, v]) => {
      if (v) query.set(k, v)
    })
    if (sort !== "Featured") query.set("sort", sort)
    if (current !== "Grid") query.set("view", current)
    window.history.replaceState(
      null,
      "",
      window.location.pathname + (query.size ? "?" + query.toString() : ""),
    )
    setLimit(12)
  }
  function change(values: Partial<Filters>) {
    const next = { ...filters, ...values }
    setFilters(next)
    sync(next, order, view)
  }
  return (
    <div className="wrap browse-page">
      <div className="section-row">
        <h1>{favorites ? "Saved Properties" : "Explore Properties"}</h1>
        <Link className="text-link" href="/match">
          Find my ideal property <ArrowRight />
        </Link>
      </div>
      <div className="search-tools" inert={!ready}>
        <label className="search-input">
          <Search size={19} />
          <input
            type="search"
            placeholder="Search by name, keyword or reference"
            aria-label="Keyword search"
            value={filters.q}
            onChange={(e) => change({ q: e.target.value })}
          />
        </label>
        <select
          value={filters.location}
          onChange={(e) => change({ location: e.target.value, province: "", city: "", barangay: "" })}
          aria-label="Location"
        >
          <option value="">All locations</option>
          {locations.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          value={filters.type}
          onChange={(e) => change({ type: e.target.value })}
          aria-label="Property type"
        >
          <option value="">All property types</option>
          {propertyTypes.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          value={filters.purpose}
          onChange={(e) => change({ purpose: e.target.value })}
          aria-label="Sale or rent"
        >
          <option value="">Buy or rent</option>
          {purposes.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <Button onClick={() => setAdvanced(true)}>
          <SlidersHorizontal />
          All filters{active.length ? " (" + active.length + ")" : ""}
        </Button>
      </div>
      {active.length > 0 && (
        <div className="chips">
          {active.map((k) => (
            <button key={k} onClick={() => change({ [k]: "" })}>
              {labels[k]} · {filters[k].replaceAll("|", ", ")} <X size={14} />
            </button>
          ))}
          <button className="clear" onClick={() => change(initialFilters)}>
            Clear all
          </button>
        </div>
      )}
      <div className="results-heading">
        <span aria-live="polite">
          {results.length} {results.length === 1 ? "property" : "properties"}
        </span>
        <select
          aria-label="Sort properties"
          value={order}
          onChange={(e) => {
            setOrder(e.target.value)
            sync(filters, e.target.value, view)
          }}
        >
          {orderings.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <div className="segments">
          {views.map(([v, Icon]) => (
            <button
              key={v}
              aria-pressed={view === v}
              onClick={() => {
                setView(v)
                sync(filters, order, v)
              }}
              aria-label={v + " view"}
              title={v + " view"}
            >
              <Icon size={18} />
            </button>
          ))}
        </div>
      </div>
      {!results.length ? (
        <div className="empty">
          {favorites && !homesHere.length ? (
            <>
              <h3>No saved homes yet</h3>
              <p>Tap a heart on a property to keep it here on this device.</p>
              <Button asChild>
                <Link href="/properties">Explore properties</Link>
              </Button>
            </>
          ) : (
            <>
              <h3>No properties match these filters.</h3>
              <p>Try a wider budget or a nearby area.</p>
              <Button variant="outline" onClick={() => change(initialFilters)}>
                Reset filters
              </Button>
            </>
          )}
        </div>
      ) : view === "Map" ? (
        <div className="map-results">
          <LocationMap places={results} />
          <PropertyGrid properties={results} list />
        </div>
      ) : (
        <>
          <PropertyGrid eager properties={results.slice(0, limit)} list={view === "List"} />
          {limit < results.length && (
            <div className="load-row">
              <Button variant="outline" onClick={() => setLimit(limit + 12)}>
                Show more properties
              </Button>
            </div>
          )}
        </>
      )}
      <Modal wide title="All filters" open={advanced} onClose={() => setAdvanced(false)}>
        <FilterMenu homes={homes} filters={filters} change={change} />
        <div className="filter-actions">
          <button className="text-link" onClick={() => change(initialFilters)}>
            Reset all
          </button>
          <Button onClick={() => setAdvanced(false)}>
            Show {results.length} {results.length === 1 ? "property" : "properties"}
          </Button>
        </div>
      </Modal>
    </div>
  )
}
export function Compare({ homes }: { homes: Property[] }) {
  const { ids, toggle, clear } = useSaved("compare")
  const choices = ids
    .map((id) => homes.find((p) => p.id === id))
    .filter((p): p is Property => !!p)
    .slice(0, 4)
  const rows: [string, (p: Property) => string | number][] = [
    ["Price", (p) => money(p.price) + (p.purpose === "For Rent" ? " / month" : "")],
    ["Location", place],
    ["Property type", (p) => p.type],
    ["Listing", (p) => p.purpose],
    ["Status", (p) => p.status],
    ["Completion", (p) => p.completion],
    ["Bedrooms", (p) => p.bedrooms],
    ["Bathrooms", (p) => p.bathrooms],
    ["Floor area", (p) => (p.floor_area ? p.floor_area + " m²" : "—")],
    ["Lot area", (p) => (p.lot_area ? p.lot_area + " m²" : "—")],
    ["Parking", (p) => p.parking],
    ["Furnishing", (p) => p.furnishing],
    ["Amenities", (p) => p.amenities.join(", ") || "—"],
    ["Reference", (p) => p.reference],
  ]
  return (
    <section className="wrap browse-page">
      <div className="section-row">
        <h1>Compare Properties</h1>
        <Link href="/properties" className="text-link">
          Add properties <ArrowRight />
        </Link>
      </div>
      {choices.length ? (
        <div className="table-frame">
          <table className="compare-table">
            <thead>
              <tr>
                <th>
                  <button className="plain-action" onClick={clear}>
                    <Trash2 size={16} /> Clear all
                  </button>
                </th>
                {choices.map((p) => (
                  <th key={p.id}>
                    <div className="compare-item">
                      <Photo src={p.images[0]} sizes="260px" alt={p.title} />
                      <button aria-label={"Remove " + p.title} className="round" onClick={() => toggle(p.id)}>
                        <X size={18} />
                      </button>
                    </div>
                    <Link href={"/properties/" + p.slug}>{p.title}</Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {choices.map((p) => (
                    <td key={p.id}>{value(p)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          Select up to four properties to see how they compare.
          <Button asChild>
            <Link href="/properties">Browse properties</Link>
          </Button>
        </div>
      )}
    </section>
  )
}
