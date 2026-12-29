import { Booking } from "@/components/public/booking"
import { catalog, website } from "@/lib/server/public"
import { read } from "@/lib/server/database"
import { takenSlots } from "@/lib/server/appointments"
import { bookable } from "@/lib/server/requests"
import { labelOf, manilaDay } from "@/lib/utils"
export const metadata = { title: "Book a viewing or consultation" }
export default async function Book({
  searchParams,
}: {
  searchParams: Promise<{ property?: string; kind?: string }>
}) {
  const [{ property, kind }, site, properties, taken] = await Promise.all([
    searchParams,
    website(),
    catalog(),
    read((db) => takenSlots(db)),
  ])
  return (
    <div className="wrap narrow-page">
      <div className="page-intro">
        <h1>Book a Viewing</h1>
        <p>Tour a home in person or set up an online or office consultation.</p>
      </div>
      <Booking
        initial={{ today: manilaDay(), hours: site.hours, taken }}
        homes={properties.filter(bookable).map((p) => ({ id: p.id, label: labelOf(p) }))}
        id={property}
        mode={kind}
        demo={site.demo}
      />
    </div>
  )
}
