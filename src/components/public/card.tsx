"use client"
import {
  ArrowUpRight,
  Bath,
  BedDouble,
  ChevronLeft,
  ChevronRight,
  LandPlot,
  MapPin,
  Maximize2,
} from "lucide-react"
import { useState } from "react"
import Link from "next/link"
import type { Property } from "@/lib/domain"
import { cn, money, place } from "@/lib/utils"
import { Photo } from "../ui/media"
import { SaveButton, CompareButton } from "./saved"

export function PropertyCard({
  property: p,
  list = false,
  priority = false,
}: {
  property: Property
  list?: boolean
  priority?: boolean
}) {
  const [current, setCurrent] = useState(0)
  const url = "/properties/" + p.slug
  const total = p.images.length
  const tag =
    p.status === "Available" ? (p.completion === "Pre-selling" ? "Pre-selling" : p.purpose) : p.status
  return (
    <article className={cn("property-card", list && "property-row")}>
      <div className="card-visual">
        <Link href={url} aria-label={"Open " + p.title}>
          <Photo priority={priority} src={p.images[current]} alt={p.title + " – photo " + (current + 1)} />
        </Link>
        <span className={cn("property-tag", tag === "For Rent" && "rent")}>{tag}</span>
        <SaveButton id={p.id} />
        {total > 1 && (
          <>
            <button
              className="round carousel-arrow previous"
              aria-label="Previous photo"
              onClick={() => setCurrent((current + total - 1) % total)}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              className="round carousel-arrow next"
              aria-label="Next photo"
              onClick={() => setCurrent((current + 1) % total)}
            >
              <ChevronRight size={18} />
            </button>
            <div className="carousel-dots">
              {p.images.map((src, i) => (
                <button
                  aria-label={"Show photo " + (i + 1)}
                  aria-pressed={current === i}
                  key={src + i}
                  onClick={() => setCurrent(i)}
                />
              ))}
            </div>
          </>
        )}
      </div>
      <div className="card-info">
        <div className="card-price">
          {money(p.price)}
          {p.purpose === "For Rent" && <small> / month</small>}
          {p.demo && <span className="sample-label">Sample</span>}
        </div>
        <h3>
          <Link href={url}>{p.title}</Link>
        </h3>
        <div className="card-place">
          <MapPin size={15} />
          {place(p)}
        </div>
        <div className="card-specs">
          {!!p.bedrooms && (
            <span>
              <BedDouble />
              {p.bedrooms} <span>Bed{p.bedrooms > 1 ? "s" : ""}</span>
            </span>
          )}
          {!!p.bathrooms && (
            <span>
              <Bath />
              {p.bathrooms} <span>Bath{p.bathrooms > 1 ? "s" : ""}</span>
            </span>
          )}
          {!!p.floor_area && (
            <span title="Floor area">
              <Maximize2 />
              {p.floor_area.toLocaleString()} m²<span className="sr-only"> floor</span>
            </span>
          )}
          {!!p.lot_area && (
            <span title="Lot area">
              <LandPlot />
              {p.lot_area.toLocaleString()} m²<span className="sr-only"> lot</span>
            </span>
          )}
        </div>
        <div className="card-bottom">
          <CompareButton id={p.id} />
          <Link href={url}>
            View Details <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </article>
  )
}
export function PropertyGrid({
  properties,
  list = false,
  eager = false,
}: {
  properties: Property[]
  list?: boolean
  eager?: boolean
}) {
  return (
    <div className={list ? "property-list" : "property-grid"}>
      {properties.map((p, i) => (
        <PropertyCard priority={eager && i < 3} key={p.id} property={p} list={list} />
      ))}
    </div>
  )
}
