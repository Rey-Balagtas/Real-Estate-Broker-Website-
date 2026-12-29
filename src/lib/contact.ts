import type { Content } from "./domain"
import { isEmpty } from "./utils"

// Sample contact details should never open a dialler or start a real message.
export function contactLinks(c: Content) {
  const phone = c.phone.replace(/[^+\d]/g, "")
  const whatsapp = c.whatsapp.replace(/\D/g, "").replace(/^0/, "63")
  return {
    phone: !isEmpty(c.phone) && phone !== "+639000000000" ? "tel:" + phone : "",
    email: !isEmpty(c.email) && !c.email.endsWith("@example.com") ? "mailto:" + c.email : "",
    messenger: !isEmpty(c.messenger) ? c.messenger : "",
    whatsapp: whatsapp ? "https://wa.me/" + whatsapp : "",
  }
}
