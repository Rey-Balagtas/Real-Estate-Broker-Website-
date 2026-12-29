import { ContactDetails } from "@/components/public/contact-details"
import { RequestForm } from "@/components/public/request-form"
import { LocationMap } from "@/components/public/map"
import { website } from "@/lib/server/public"
import { isEmpty } from "@/lib/utils"
export const metadata = { title: "Contact the broker" }
export default async function Contact() {
  const { content: c, demo } = await website()
  return (
    <div className="wrap narrow-page contact-layout">
      <div>
        <h1>Get in Touch</h1>
        <p>Tell me about your plans, ask about a listing, or arrange a conversation.</p>
        {demo && <p className="note">Sample contact information and office location</p>}
        <ContactDetails content={c} />
        {!isEmpty(c.office) && (
          <LocationMap
            places={[{ latitude: c.latitude, longitude: c.longitude, title: c.office }]}
            label="Office location"
          />
        )}
      </div>
      <section id="inquiry" className="panel">
        <h2>Send a message</h2>
        <RequestForm action="contact" demo={demo} />
      </section>
    </div>
  )
}
