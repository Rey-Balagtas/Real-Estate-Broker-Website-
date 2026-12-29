import Link from "next/link"
import { Mark } from "@/components/brand"
import { Button } from "@/components/ui/button"
export default function Missing() {
  return (
    <section className="lost">
      <Mark />
      <p>404</p>
      <h1>This address isn’t on the map.</h1>
      <p>The listing may have moved or is no longer public.</p>
      <div className="actions">
        <Button asChild variant="gold">
          <Link href="/properties">Browse properties</Link>
        </Button>
        <Link href="/">Return home</Link>
      </div>
    </section>
  )
}
