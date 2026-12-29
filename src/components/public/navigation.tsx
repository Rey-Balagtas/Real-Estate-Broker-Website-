"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import {
  CalendarDays,
  Heart,
  Menu,
  MessageCircle,
  Phone,
  Info,
  Scale,
  Mail,
  MessagesSquare,
  ArrowUpRight,
  X,
} from "lucide-react"
import { type Content } from "@/lib/domain"
import { Brand } from "../brand"
import { Button } from "../ui/button"
import { Modal } from "../ui/modal"
import { useSaved } from "./saved"
import { contactLinks } from "@/lib/contact"
import { cn, isEmpty } from "@/lib/utils"

export const navigation = [
  ["Home", "/"],
  ["Properties", "/properties"],
  ["Buy", "/buy"],
  ["Sell", "/sell"],
  ["About", "/about"],
  ["Mortgage Calculator", "/mortgage-calculator"],
  ["Contact", "/contact"],
]
export function Header({ content }: { content: Content }) {
  const path = usePathname(),
    home = path === "/"
  const [mobile, setMobile] = useState(false)
  const { ids } = useSaved("favorites")
  const links = navigation.map(([label, url]) => (
    <Link
      key={url}
      href={url}
      aria-current={
        path === url || (url === "/properties" && path.startsWith("/properties/")) ? "page" : undefined
      }
      onClick={() => setMobile(false)}
    >
      {label}
    </Link>
  ))
  return (
    <header className={cn("public-header", home && "home-header")}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="wrap nav-inner">
        <Brand content={content} />
        <nav className="main-nav" aria-label="Main navigation">
          {links}
        </nav>
        <div className="header-actions">
          <Link
            href="/favorites"
            className="favorite-link"
            aria-label={"Favorites, " + ids.length + " saved"}
          >
            <Heart size={22} strokeWidth={1.7} />
            {!!ids.length && <b>{ids.length}</b>}
          </Link>
          <Button asChild variant="gold" className="book-btn">
            <Link href="/book">
              <CalendarDays size={17} />
              Book a Viewing
            </Link>
          </Button>
          <button className="menu-toggle" onClick={() => setMobile(true)} aria-label="Open navigation">
            <Menu />
          </button>
        </div>
      </div>
      <Modal className="mobile-menu" open={mobile} title="Menu" onClose={() => setMobile(false)}>
        <nav aria-label="Mobile navigation">
          {links}
          <Link href="/favorites" onClick={() => setMobile(false)}>
            Favorites ({ids.length})
          </Link>
          <Link href="/match" onClick={() => setMobile(false)}>
            Find my ideal property
          </Link>
        </nav>
        <Button asChild className="w-full">
          <Link href="/book" onClick={() => setMobile(false)}>
            <CalendarDays />
            Book a Viewing
          </Link>
        </Button>
      </Modal>
    </header>
  )
}

export function SocialLinks({ content: c }: { content: Content }) {
  const entries = [
    ["Facebook", c.facebook],
    ["Instagram", c.instagram],
    ["TikTok", c.tiktok],
    ["Messenger", c.messenger],
    ["WhatsApp", contactLinks(c).whatsapp],
  ]
  return (
    <div className="social-links">
      {entries
        .filter(([, url]) => !isEmpty(url))
        .map(([name, url]) => (
          <a href={url} key={name} target="_blank" rel="noopener noreferrer">
            {name}
            <ArrowUpRight size={13} />
          </a>
        ))}
    </div>
  )
}
export function QuickContact({ content: c, demo }: { content: Content; demo: boolean }) {
  const path = usePathname()
  const { ids, clear } = useSaved("compare")
  const [panel, setPanel] = useState<"demo" | "contact" | null>(null)
  const urls = contactLinks(c)
  const close = () => setPanel(null)
  return (
    <>
      {demo && (
        <button className="demo-badge" onClick={() => setPanel("demo")}>
          <Info size={14} /> Demo mode
        </button>
      )}
      <button className="floating-contact" onClick={() => setPanel("contact")} aria-label="Contact broker">
        <MessageCircle size={26} strokeWidth={1.8} />
      </button>
      {!!ids.length && path !== "/compare" && (
        <div className="compare-bar">
          <Link href="/compare">
            <Scale size={18} /> Compare ({ids.length}/4)
          </Link>
          <button onClick={clear} aria-label="Clear comparison">
            <X size={16} />
          </button>
        </div>
      )}
      <Modal open={panel === "demo"} title="Demonstration website" onClose={close}>
        <p>
          The sample listings, reviews, broker profile, credentials and contact details are fictional. Stock
          photos illustrate the design.
        </p>
        <p className="muted my-4">
          Forms save to the dashboard. Please use test information only. Submissions are kept separate from
          sample records.
        </p>
        <Button asChild>
          <Link href="/admin" onClick={close}>
            Broker dashboard <ArrowUpRight />
          </Link>
        </Button>
      </Modal>
      <Modal open={panel === "contact"} title="Get in touch" onClose={close}>
        <p className="muted mb-5">Ask about a property or arrange a private consultation.</p>
        <div className="stack">
          <Button asChild>
            <Link href="/contact" onClick={close}>
              <Mail /> Send an inquiry
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/book" onClick={close}>
              <CalendarDays /> Book a viewing
            </Link>
          </Button>
          {urls.phone && (
            <Button asChild variant="outline">
              <a href={urls.phone}>
                <Phone /> Call broker
              </a>
            </Button>
          )}
          {urls.messenger && (
            <Button asChild variant="outline">
              <a href={urls.messenger}>
                <MessagesSquare /> Message on Messenger
              </a>
            </Button>
          )}
          {urls.whatsapp && (
            <Button asChild variant="outline">
              <a href={urls.whatsapp}>
                <MessageCircle /> Chat on WhatsApp
              </a>
            </Button>
          )}
          {!urls.phone && !urls.whatsapp && !urls.messenger && (
            <p className="note">Direct phone and chat links haven’t been configured.</p>
          )}
        </div>
      </Modal>
    </>
  )
}
