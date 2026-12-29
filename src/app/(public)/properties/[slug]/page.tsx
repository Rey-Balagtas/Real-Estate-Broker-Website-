import type { Metadata } from "next"
import { headers } from "next/headers"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Bath, BedDouble, CarFront, Check, ChevronRight, LandPlot, MapPin, Maximize2 } from "lucide-react"
import { catalog, propertyBySlug, website } from "@/lib/server/public"
import { address, money, place } from "@/lib/utils"
import { allowIndexing } from "@/lib/settings"
import { origin } from "@/lib/server/env"
import { Gallery, BrokerCard, PropertyActions, MobileActions } from "@/components/public/detail"
import { LocationMap } from "@/components/public/map"
import { Mortgage } from "@/components/public/mortgage"
import { PropertyGrid } from "@/components/public/card"
import { Tour } from "@/components/public/tour"

type Props = { params: Promise<{ slug: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await propertyBySlug((await params).slug)
  if (!p) return { title: "Listing unavailable" }
  const title = p.title + " • " + money(p.price) + " in " + place(p)
  const description = p.description.slice(0, 155)
  const url = "/properties/" + p.slug
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, images: p.images.slice(0, 1), type: "website", locale: "en_PH" },
    twitter: { card: "summary_large_image", title, description, images: p.images.slice(0, 1) },
    robots: p.demo || !allowIndexing(await website()) ? { index: false, follow: false } : undefined,
  }
}
export default async function Detail({ params }: Props) {
  const p = await propertyBySlug((await params).slug)
  if (!p) notFound()
  const [site, homes, requestHeaders] = await Promise.all([website(), catalog(), headers()])
  const score = (item: typeof p) =>
    Number(item.type === p.type) * 3 +
    Number(item.province === p.province) * 2 +
    Number(item.purpose === p.purpose) * 2
  const similar = homes
    .filter((h) => h.id !== p.id && h.status === "Available")
    .sort((a, b) => score(b) - score(a))
    .slice(0, 3)
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: p.title,
    url: origin() + "/properties/" + p.slug,
    description: p.description,
    image: p.images.map((src) => origin() + src),
    datePosted: p.created_at,
    offers: { "@type": "Offer", priceCurrency: "PHP", price: p.price },
  }
  const specs = [
    [BedDouble, "Bedrooms", p.bedrooms],
    [Bath, "Bathrooms", p.bathrooms],
    [Maximize2, "Floor area", p.floor_area ? p.floor_area + " m²" : "—"],
    [LandPlot, "Lot area", p.lot_area ? p.lot_area + " m²" : "—"],
    [CarFront, "Parking", p.parking],
  ] as const
  return (
    <div className="wrap detail-page">
      {!p.demo && allowIndexing(site) && (
        <script
          type="application/ld+json"
          nonce={requestHeaders.get("x-nonce") ?? undefined}
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <ChevronRight />
        <Link href="/properties">Properties</Link>
        <ChevronRight />
        <span>{p.title}</span>
      </nav>
      <Gallery photos={p.images} title={p.title} />
      <div className="detail-layout">
        <div className="detail-main">
          <div className="detail-labels">
            <span className="property-tag">{p.purpose}</span>
            <span>{p.status}</span>
            <span>{p.reference}</span>
            {p.demo && <span className="sample-label">Fictional listing</span>}
          </div>
          <h1>{p.title}</h1>
          <p className="inline-icon muted">
            <MapPin size={18} />
            {address(p)}
          </p>
          <p className="detail-price">
            {money(p.price)}
            {p.purpose === "For Rent" && <small> / month</small>}
          </p>
          <PropertyActions p={p} />
          <MobileActions p={p} demo={site.demo} />
          <div className="spec-grid">
            {specs.map(([Icon, name, value]) => (
              <div key={name}>
                <Icon />
                <b>{value}</b>
                <span>{name}</span>
              </div>
            ))}
          </div>
          <section className="property-section">
            <h2>About this property</h2>
            <div className="detail-labels">
              <strong>{p.type}</strong>
              <span>{p.completion}</span>
              <span>{p.furnishing}</span>
            </div>
            <p className="description">{p.description}</p>
          </section>
          {!!p.amenities.length && (
            <section className="property-section">
              <h2>Features &amp; amenities</h2>
              <ul className="features-list">
                {p.amenities.map((v, i) => (
                  <li key={v + i}>
                    <Check size={17} />
                    {v}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!!p.plans.length && (
            <section className="property-section">
              <h2>Floor plans</h2>
              <Gallery photos={p.plans} title="Floor plans" plans />
            </section>
          )}
          {p.video && <Tour label="Video tour" url={p.video} />}
          {p.tour && <Tour label="360° virtual tour" url={p.tour} />}
          <section className="property-section">
            <h2>Location &amp; nearby places</h2>
            <LocationMap places={[p]} />
            <ul className="features-list mt-5">
              {p.nearby.map((v, i) => (
                <li key={v + i}>
                  <MapPin size={16} />
                  {v}
                </li>
              ))}
            </ul>
          </section>
          {p.purpose === "For Sale" && (
            <section className="property-section">
              <h2>Estimate your monthly payment</h2>
              <Mortgage value={p.price} compact />
            </section>
          )}
        </div>
        <BrokerCard site={site} p={p} />
      </div>
      {!!similar.length && (
        <section className="section-pad similar">
          <h2>Similar Properties</h2>
          <PropertyGrid properties={similar} />
        </section>
      )}
    </div>
  )
}
