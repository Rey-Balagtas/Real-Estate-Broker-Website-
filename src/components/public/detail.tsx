"use client"
import { useRef, useState } from "react"
import Link from "next/link"
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  Expand,
  FileDown,
  GalleryHorizontalEnd,
  Mail,
  MessageCircle,
  MessagesSquare,
  Phone,
  Share2,
} from "lucide-react"
import type { Property, Site } from "@/lib/domain"
import { money, isEmpty } from "@/lib/utils"
import { Button } from "../ui/button"
import { Modal } from "../ui/modal"
import { Photo } from "../ui/media"
import { RequestForm } from "./request-form"
import { contactLinks } from "@/lib/contact"
import { CompareButton, SaveButton } from "./saved"

export function Gallery({
  photos,
  title,
  plans = false,
}: {
  photos: string[]
  title: string
  plans?: boolean
}) {
  const [active, setActive] = useState(0)
  const [expanded, open] = useState(false)
  const start = useRef(0)
  const move = (delta: number) => setActive((v) => (v + photos.length + delta) % photos.length)
  const show = (index: number) => {
    setActive(index)
    open(true)
  }
  return (
    <>
      <div className={plans ? "floor-plan-grid" : "detail-gallery count-" + Math.min(3, photos.length)}>
        {photos.slice(0, plans ? photos.length : 3).map((src, index) => (
          <button
            className="gallery-image"
            key={src + index}
            onClick={() => show(index)}
            aria-label={"Enlarge " + (plans ? "floor plan " : "photo ") + (index + 1)}
          >
            <Photo
              src={src}
              alt={title + " " + (index + 1)}
              priority={index === 0 && !plans}
              sizes={index === 0 ? "(max-width:760px) 100vw, 65vw" : "35vw"}
              fit={plans ? "contain" : "cover"}
            />
            {!index && (
              <span className="enlarge">
                <Expand size={18} />
              </span>
            )}
          </button>
        ))}
        {!plans && (
          <button className="all-photos" onClick={() => show(0)}>
            <GalleryHorizontalEnd size={18} />
            View all {photos.length} photos
          </button>
        )}
      </div>
      <Modal
        open={expanded}
        onClose={() => open(false)}
        title={title + " · " + (active + 1) + " / " + photos.length}
        className="lightbox"
        wide
      >
        <div
          className="lightbox-stage"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") move(1)
            if (e.key === "ArrowLeft") move(-1)
          }}
          onTouchStart={(e) => {
            start.current = e.touches[0].clientX
          }}
          onTouchEnd={(e) => {
            const delta = e.changedTouches[0].clientX - start.current
            if (Math.abs(delta) > 40) move(delta < 0 ? 1 : -1)
          }}
          ref={(el) => {
            if (el && expanded) el.focus({ preventScroll: true })
          }}
        >
          <Photo src={photos[active]} alt={title + " " + (active + 1)} fit="contain" sizes="100vw" />
          {photos.length > 1 && (
            <>
              <button className="round" onClick={() => move(-1)} aria-label="Previous image">
                <ChevronLeft />
              </button>
              <button className="round" onClick={() => move(1)} aria-label="Next image">
                <ChevronRight />
              </button>
            </>
          )}
        </div>
      </Modal>
    </>
  )
}
export function PropertyActions({ p }: { p: Property }) {
  const [share, open] = useState("")
  const [copied, status] = useState("")
  return (
    <div className="property-actions">
      <SaveButton id={p.id} label />
      <CompareButton id={p.id} />
      <button
        className="plain-action"
        onClick={() => {
          open(location.href)
          status("")
        }}
      >
        <Share2 size={17} /> Share
      </button>
      <a className="plain-action" href={"/api/brochures/" + p.id + "?download=1"}>
        <FileDown size={17} /> PDF brochure
      </a>
      <Modal open={!!share} title="Share this property" onClose={() => open("")}>
        <p>
          {p.title} · {p.reference}
        </p>
        <input
          className="control my-4"
          readOnly
          value={share}
          aria-label="Property link"
          onFocus={(e) => e.target.select()}
        />
        <div className="actions">
          <Button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(share)
                status("Link copied.")
              } catch {
                status("Select the link above and copy it manually.")
              }
            }}
          >
            <Copy /> Copy link
          </Button>
          <a
            className="text-link"
            href={"https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(share)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Facebook
          </a>
          <a
            className="text-link"
            href={"https://wa.me/?text=" + encodeURIComponent(p.title + " " + share)}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
          <a
            className="text-link"
            href={"mailto:?subject=" + encodeURIComponent(p.title) + "&body=" + encodeURIComponent(share)}
          >
            Email
          </a>
        </div>
        <p role="status" className="mt-4 note">
          {copied}
        </p>
      </Modal>
    </div>
  )
}
function Inquire({ p, demo, short = false }: { p: Property; demo: boolean; short?: boolean }) {
  const [open, show] = useState(false)
  return (
    <>
      <Button variant="outline" onClick={() => show(true)}>
        <Mail />
        {short ? "Inquire" : "Inquire About This Property"}
      </Button>
      <Modal open={open} onClose={() => show(false)} title="Inquire about this property">
        <p className="mb-4">
          {p.title} · {p.reference} · {money(p.price)}
        </p>
        <RequestForm action="inquiry" property={p.id} demo={demo} />
      </Modal>
    </>
  )
}
export function MobileActions({ p, demo }: { p: Property; demo: boolean }) {
  const available = ["Available", "Under Negotiation"].includes(p.status)
  return (
    <div className="listing-shortcuts">
      <Inquire p={p} demo={demo} short />
      {available ? (
        <Button asChild>
          <Link href={"/book?property=" + p.id}>
            <CalendarDays />
            Book a viewing
          </Link>
        </Button>
      ) : (
        <Button asChild>
          <a href="#broker-info">
            <Phone />
            Contact broker
          </a>
        </Button>
      )}
    </div>
  )
}
export function BrokerCard({ p, site }: { p: Property; site: Site }) {
  const c = site.content,
    links = contactLinks(c)
  if (links.whatsapp)
    links.whatsapp +=
      "?text=" + encodeURIComponent("I’m interested in " + p.title + " (" + p.reference + ").")
  const available = ["Available", "Under Negotiation"].includes(p.status)
  return (
    <aside className="panel broker-card" id="broker-info">
      <div className="broker-mini">
        {c.portrait && (
          <div className="avatar">
            <Photo src={c.portrait} alt={site.demo ? "Stock portrait" : c.broker} sizes="80px" />
          </div>
        )}
        <div>
          <h3>
            {isEmpty(c.broker) ? (isEmpty(c.business) ? "Your real estate broker" : c.business) : c.broker}
          </h3>
          <p>{site.demo ? "Sample broker" : "Independent broker"}</p>
          {!isEmpty(c.license) && <small>PRC {c.license}</small>}
        </div>
      </div>
      <div className="stack">
        {available ? (
          <Button asChild>
            <Link href={"/book?property=" + p.id}>
              <CalendarDays /> Schedule a Viewing
            </Link>
          </Button>
        ) : (
          <span className="note">
            This listing is currently {p.status.toLowerCase()}. Ask about similar options.
          </span>
        )}
        <Inquire p={p} demo={site.demo} />
      </div>
      <div className="broker-methods">
        {(
          [
            ["Call Broker", links.phone, Phone],
            ["Message on Messenger", links.messenger, MessagesSquare],
            ["Chat on WhatsApp", links.whatsapp, MessageCircle],
          ] as const
        ).map(([label, url, Icon]) =>
          url ? (
            <a key={label} href={url}>
              <Icon />
              {label}
            </a>
          ) : (
            <span key={label} aria-disabled="true">
              <Icon />
              {label}
              <small>Not set up</small>
            </span>
          ),
        )}
      </div>
    </aside>
  )
}
