import Link from "next/link"
import { Mail, MapPin, Phone } from "lucide-react"
import { Brand } from "@/components/brand"
import { isEmpty } from "@/lib/utils"
import type { Site } from "@/lib/domain"
import { contactLinks } from "@/lib/contact"
import { SocialLinks } from "./navigation"
import { AnalyticsControl } from "./analytics"
export function Footer({ site: { content: c, demo } }: { site: Site }) {
  const links = contactLinks(c)
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <Brand content={c} />
            <p>{c.footer}</p>
            {demo && (
              <p className="sample-text">
                Demonstration only. Broker details, credentials, listings, and testimonials marked as samples
                are fictional.
              </p>
            )}
            <SocialLinks content={c} />
          </div>
          <div>
            <h3>Explore</h3>
            <Link href="/properties">All properties</Link>
            <Link href="/buy">Buy a property</Link>
            <Link href="/sell">Sell a property</Link>
            <Link href="/favorites">Saved properties</Link>
            <Link href="/compare">Compare properties</Link>
          </div>
          <div>
            <h3>Work with me</h3>
            <Link href="/about">About the broker</Link>
            <Link href="/match">Find my ideal property</Link>
            <Link href="/mortgage-calculator">Mortgage calculator</Link>
            <Link href="/book">Book a viewing</Link>
            <Link href="/contact">Contact</Link>
          </div>
          <div>
            <h3>{isEmpty(c.broker) ? "Broker details" : c.broker}</h3>
            {!isEmpty(c.phone) && (
              <a href={links.phone || "/contact"}>
                <Phone />
                {c.phone}
              </a>
            )}
            {!isEmpty(c.email) && (
              <a href={links.email || "/contact"}>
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
            {!isEmpty(c.license) && (
              <p>
                PRC License No. {c.license}
                {!isEmpty(c.registration) && (
                  <>
                    <br />
                    DHSUD No. {c.registration}
                  </>
                )}
              </p>
            )}
          </div>
        </div>
        <div className="legal-line">
          <span>
            © {new Date().getFullYear()} {isEmpty(c.business) ? "Real Estate Philippines" : c.business}
          </span>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms and Conditions</Link>
          <AnalyticsControl />
          <Link href="/admin">Broker login</Link>
        </div>
      </div>
    </footer>
  )
}
