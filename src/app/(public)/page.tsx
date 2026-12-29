import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { website, catalog, reviews } from "@/lib/server/public"
import { Hero } from "@/components/public/hero"
import { PropertyGrid } from "@/components/public/card"
import {
  Broker,
  Consultation,
  Locations,
  PropertyTypes,
  Reviews,
  Services,
} from "@/components/public/sections"

export default async function Home() {
  const [site, properties, testimonials] = await Promise.all([website(), catalog(), reviews()])
  const featured = properties.filter((p) => p.featured).slice(0, 6)
  const locations = Array.from(new Set(properties.flatMap((p) => [p.province, p.city]))).sort()
  return (
    <>
      <Hero content={site.content} locations={locations} />
      <section className="wrap section-pad featured">
        <div className="section-row">
          <h2>{featured.length ? "Featured Properties" : "Latest Properties"}</h2>
          <Link href="/properties" className="text-link">
            View all properties <ArrowRight size={19} />
          </Link>
        </div>
        {properties.length ? (
          <PropertyGrid properties={featured.length ? featured : properties.slice(0, 3)} />
        ) : (
          <div className="empty">
            New listings are on the way. <Link href="/contact">Tell me what you’re looking for.</Link>
          </div>
        )}
      </section>
      <PropertyTypes />
      <Broker site={site} />
      <Services content={site.content} />
      <Locations content={site.content} properties={properties} />
      <Reviews reviews={testimonials} />
      <Consultation />
    </>
  )
}
