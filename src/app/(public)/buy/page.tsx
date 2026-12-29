import Link from "next/link"
import { ArrowRight, Search } from "lucide-react"
import { catalog, website } from "@/lib/server/public"
import { Photo } from "@/components/ui/media"
import { Button } from "@/components/ui/button"
import { Consultation, Services } from "@/components/public/sections"
import { PropertyGrid } from "@/components/public/card"
export const metadata = { title: "Buy a property" }
export default async function Buy() {
  const [site, homes] = await Promise.all([website(), catalog()])
  const sale = homes.filter((p) => p.purpose === "For Sale" && p.status === "Available").slice(0, 3)
  return (
    <>
      <section className="wrap section-pad editorial-split">
        <div>
          <h1>Find the right home for your next chapter.</h1>
          <p>
            Start with the places you love and the budget you’re comfortable with. I’ll help you narrow down
            your options and arrange viewings.
          </p>
          <div className="actions">
            <Button asChild>
              <Link href="/match">
                <Search /> Find My Ideal Property
              </Link>
            </Button>
            <Link className="text-link" href="/properties?purpose=For+Sale">
              Homes for sale <ArrowRight />
            </Link>
          </div>
          <Link href="/mortgage-calculator" className="underlink">
            Estimate your monthly payment
          </Link>
        </div>
        <div className="editorial-photo">
          <Photo
            priority
            src={site.content.hero[1] || site.content.hero[0] || sale[0]?.images[0]}
            alt="Modern home at dusk"
            sizes="(max-width:760px) 100vw, 45vw"
          />
        </div>
      </section>
      <Services content={site.content} />
      {!!sale.length && (
        <section className="wrap section-pad">
          <div className="section-row">
            <h2>Homes for Sale</h2>
            <Link href="/properties?purpose=For+Sale" className="text-link">
              View all <ArrowRight />
            </Link>
          </div>
          <PropertyGrid properties={sale} />
        </section>
      )}
      <Consultation />
    </>
  )
}
