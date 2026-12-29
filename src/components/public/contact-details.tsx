"use client"
import { Phone, Mail, Clock3, MapPin } from "lucide-react"
import { type Content } from "@/lib/domain"
import { contactLinks } from "@/lib/contact"
import { SocialLinks } from "./navigation"
import { isEmpty } from "@/lib/utils"
export function ContactDetails({ content: c }: { content: Content }) {
  const links = contactLinks(c)
  return (
    <div className="contact-lines">
      {!isEmpty(c.phone) && (
        <a href={links.phone || "#inquiry"}>
          <Phone />
          {c.phone}
        </a>
      )}
      {!isEmpty(c.email) && (
        <a href={links.email || "#inquiry"}>
          <Mail />
          {c.email}
        </a>
      )}
      {!isEmpty(c.office) && (
        <span>
          <MapPin />
          {c.office}
        </span>
      )}
      {c.hours_label && (
        <span>
          <Clock3 />
          {c.hours_label} (PHT)
        </span>
      )}
      <SocialLinks content={c} />
    </div>
  )
}
