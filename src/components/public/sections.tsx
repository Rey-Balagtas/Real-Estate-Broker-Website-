import Link from "next/link"
import {
  ArrowRight,
  Building,
  Building2,
  CalendarDays,
  FileCheck2,
  HandHeart,
  Handshake,
  House,
  KeyRound,
  LandPlot,
  MessagesSquare,
  SearchCheck,
  Star,
  Tractor,
  Construction,
  ShieldCheck,
} from "lucide-react"
import { type Site, type Testimonial, type Content, type Property, browseTypes } from "@/lib/domain"
import { isEmpty, initials, listText } from "@/lib/utils"
import { Button } from "../ui/button"
import { Photo } from "../ui/media"

export function PropertyTypes() {
  const icons = [House, Building2, LandPlot, Building, Tractor, KeyRound, Construction]
  return (
    <section className="type-section">
      <div className="wrap section-pad">
        <h2>Browse by Property Type</h2>
        <div className="type-grid">
          {browseTypes.map((type, index) => {
            const Icon = icons[index]
            const query =
              index === 5
                ? "purpose=For+Rent"
                : index === 6
                  ? "completion=Pre-selling"
                  : "type=" + encodeURIComponent(type)
            return (
              <Link key={type} href={"/properties?" + query}>
                <Icon size={33} strokeWidth={1.3} />
                <span>{type}</span>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}
export function Broker({ site: { content: c, demo }, full = false }: { site: Site; full?: boolean }) {
  const Title = full ? "h1" : "h2"
  return (
    <section className="wrap section-pad broker-block">
      <div className="portrait">
        <Photo
          src={c.portrait}
          alt={demo ? "Stock portrait used for the sample broker" : c.broker}
          sizes="(max-width:760px) 100vw, 44vw"
        />
        {demo && <span>Sample profile · Stock photo</span>}
      </div>
      <div className="broker-copy">
        <p className="section-kicker">Meet your broker</p>
        <Title>{isEmpty(c.broker) ? "Independent Real Estate Broker" : c.broker}</Title>
        <div className="credentials">
          {!isEmpty(c.license) && (
            <span>
              <ShieldCheck size={17} /> PRC {c.license}
            </span>
          )}
          {!isEmpty(c.registration) && <span>DHSUD {c.registration}</span>}
        </div>
        {!isEmpty(c.biography) && <p>{c.biography}</p>}
        {full && c.career && <p>{c.career}</p>}
        <div className="broker-stats">
          {[
            [c.experience, "Years of experience"],
            [c.sold, "Properties sold"],
            [c.happy, "Happy clients"],
          ]
            .filter(([v]) => !isEmpty(v))
            .map(([v, label]) => (
              <div key={label}>
                <strong>{v}</strong>
                <span>{label}</span>
              </div>
            ))}
        </div>
        <div className="actions">
          <Button asChild>
            <Link href="/contact">Contact Me</Link>
          </Button>
          {full ? (
            <Button asChild variant="outline">
              <Link href="/book">Book a Viewing</Link>
            </Button>
          ) : (
            <Link className="text-link" href="/about">
              Learn More <ArrowRight />
            </Link>
          )}
        </div>
      </div>
    </section>
  )
}
export function Services({ content: c }: { content: Content }) {
  const icons = [MessagesSquare, SearchCheck, FileCheck2, CalendarDays, HandHeart]
  if (!c.services.length) return null
  return (
    <section className="services">
      <div className="wrap section-pad">
        <h2>Why Work With Me</h2>
        <div className="services-grid">
          {c.services.map(({ title, detail }, i) => {
            const Icon = icons[i] || Handshake
            return (
              <div key={title + i}>
                <Icon size={31} strokeWidth={1.45} />
                <h3>{title}</h3>
                <p>{detail}</p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
export function Locations({ content: c, properties }: { content: Content; properties: Property[] }) {
  if (!c.locations.length) return null
  return (
    <section className="wrap section-pad">
      <h2>Featured Locations</h2>
      <div className="location-grid">
        {c.locations.map(({ image, name }, i) => {
          const nearby = properties.filter((p) => [p.city, p.province, p.barangay].includes(name))
          const count = nearby.length
          return (
            <Link
              key={name + i}
              className="location-tile"
              href={"/properties?location=" + encodeURIComponent(name)}
            >
              <Photo src={image || nearby[0]?.images[0]} alt="" sizes="(max-width:800px) 50vw, 25vw" />
              <div>
                <h3>{name}</h3>
                <span>
                  {count} {count === 1 ? "property" : "properties"}
                  <ArrowRight size={17} />
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
export function Reviews({ reviews }: { reviews: Testimonial[] }) {
  if (!reviews.length) return null
  return (
    <section className="reviews">
      <div className="wrap section-pad">
        <div className="section-row">
          <h2>Client Testimonials</h2>
          {reviews.some((r) => r.demo) && <span className="muted">Sample reviews are fictional</span>}
        </div>
        <div className="review-grid" tabIndex={0} role="region" aria-label="Scrollable testimonials">
          {reviews.map((r) => (
            <figure key={r.id}>
              <div className="stars" aria-label={r.rating + " out of 5 stars"}>
                {Array.from({ length: r.rating }, (_, i) => (
                  <Star key={i} fill="currentColor" size={16} />
                ))}
                {r.demo && <span className="sample-label">Sample review</span>}
              </div>
              <blockquote>“{r.quote}”</blockquote>
              <figcaption>
                <span className="avatar">
                  {r.photo ? <Photo src={r.photo} sizes="45px" alt="" /> : initials(r.name)}
                </span>
                <div>
                  <strong>{r.name}</strong>
                  <small>{r.detail}</small>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
export function Consultation() {
  return (
    <section className="consult">
      <div className="wrap">
        <div>
          <h2>Let’s talk about your next move.</h2>
          <p>
            <Link href="/buy">Looking to buy a property?</Link>{" "}
            <Link href="/sell">Planning to sell yours?</Link>
          </p>
        </div>
        <Button asChild variant="gold" size="lg">
          <Link href="/book?kind=Online+consultation">
            <CalendarDays size={19} />
            Schedule a free consultation
          </Link>
        </Button>
      </div>
    </section>
  )
}
export function MoreAbout({ content: c }: { content: Content }) {
  return (
    <section className="wrap more-about">
      {[
        ["Mission & values", c.mission],
        ["Certifications", c.certifications],
        ["Areas of expertise", c.expertise],
        ["Service locations", c.areas],
      ]
        .filter(([, v]) => !isEmpty(v))
        .map(([title, v]) => (
          <div key={title}>
            <h3>{title}</h3>
            {title === "Mission & values" ? (
              <p>{v}</p>
            ) : (
              <ul>
                {listText(v).map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
    </section>
  )
}
