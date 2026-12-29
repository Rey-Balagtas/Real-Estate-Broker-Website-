import { LockKeyhole } from "lucide-react"
import { RequestForm } from "@/components/public/request-form"
import { website } from "@/lib/server/public"
import { Photo } from "@/components/ui/media"
export const metadata = { title: "Sell your property" }
export default async function Sell() {
  const { content: c, demo } = await website()
  return (
    <div className="wrap narrow-page sell-layout">
      <div>
        <h1>Sell Your Property</h1>
        <p>
          Share a few details about your property. I’ll review the information with you and discuss pricing,
          timing, and the next steps.
        </p>
        <div className="inline-icon">
          <LockKeyhole size={20} /> Private review only. Your property won’t be published automatically.
        </div>
        {!!c.hero.length && (
          <div className="editorial-photo">
            <Photo src={c.hero[1] || c.hero[0]} alt="Contemporary home" sizes="40vw" />
          </div>
        )}
      </div>
      <section className="panel">
        <h2>Property submission</h2>
        <RequestForm action="seller" demo={demo} />
      </section>
    </div>
  )
}
