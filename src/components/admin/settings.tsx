"use client"
import { useState } from "react"
import Link from "next/link"
import { ArrowDown, ArrowUp, Check, ExternalLink, Eye, Pencil, Plus, Star, Trash2 } from "lucide-react"
import { readiness } from "@/lib/settings"
import { fields, type Testimonial } from "@/lib/domain"
import { Button } from "../ui/button"
import { Modal } from "../ui/modal"
import { useAdmin } from "./context"
import { Assets, EditorActions, Group, PinPicker, SampleNotice, useFields } from "./fields"
import { RecordTable } from "./table"
import { Availability } from "./schedule"
import { Badge, Panel, Sample, SectionHeader } from "./workspace"
import { Hero } from "../public/hero"
import { Broker, Locations, Services } from "../public/sections"
import { PropertyGrid } from "../public/card"
import { Brand } from "../brand"

function TestimonialEditor({ item, close }: { item?: Testimonial; close: () => void }) {
  const { save } = useAdmin()
  const [uploading, setUpload] = useState(false)
  const {
    values: v,
    set,
    field: f,
  } = useFields(item ?? { name: "", detail: "", photo: "", rating: 5, quote: "", published: false })
  return (
    <form
      className="editor"
      onSubmit={async (e) => {
        e.preventDefault()
        if (
          await save({
            table: "testimonials",
            action: "save",
            id: item?.id,
            version: item?.updated_at,
            data: v,
          })
        )
          close()
      }}
    >
      {item && <SampleNotice record={item} table="testimonials" close={close} />}
      <Group title="Client review" help="Publish only with the client’s permission.">
        {f("name", "Display name", { required: true })}
        {f("detail", "Client or location")}
        {f("rating", "Star rating", { type: "number", min: 1, max: 5, step: 1, required: true })}
        {f("published", "Published", { type: "checkbox" })}
        {f("quote", "Review", { type: "textarea", full: true, required: true })}
        <Assets
          title="Client photo"
          change={(urls) => set("photo", urls[0] || "")}
          images={v.photo ? [v.photo] : []}
          onBusy={setUpload}
        />
      </Group>
      <EditorActions onClose={close} table="testimonials" record={item} remove disabled={uploading} />
    </form>
  )
}
export function Testimonials() {
  const { data } = useAdmin()
  const [id, edit] = useState("")
  const current = data.testimonials.find((t) => t.id === id)
  return (
    <>
      <SectionHeader title="Testimonials" note="Manage the reviews on your homepage and About page.">
        <Button onClick={() => edit("new")}>
          <Plus /> Add testimonial
        </Button>
      </SectionHeader>
      <RecordTable
        name="testimonials"
        rows={data.testimonials}
        columns={[
          {
            title: "Client",
            value: (v) => v.name,
            render: (v) => (
              <>
                <button onClick={() => edit(v.id)} className="record-link">
                  {v.name}
                </button>{" "}
                <Sample demo={v.demo} />
                <small>{v.detail}</small>
              </>
            ),
          },
          {
            title: "Review",
            value: (v) => v.quote,
            render: (v) => <div className="quote-cell">{v.quote}</div>,
          },
          {
            title: "Rating",
            value: (v) => v.rating,
            render: (v) => (
              <span className="inline-icon">
                <Star size={15} fill="#c5a572" />
                {v.rating}/5
              </span>
            ),
          },
          {
            title: "Status",
            value: (v) => (v.published ? "Published" : "Private"),
            render: (v) => <Badge value={v.published ? "Published" : "Private"} />,
          },
        ]}
        action={(v) => (
          <button title="Edit testimonial" onClick={() => edit(v.id)}>
            <Pencil />
          </button>
        )}
      />
      <Modal
        title={current ? "Edit testimonial" : "New testimonial"}
        open={!!id}
        wide
        onClose={() => edit("")}
      >
        <TestimonialEditor item={current} key={id} close={() => edit("")} />
      </Modal>
    </>
  )
}
function Cleanup() {
  const { data, save, busy } = useAdmin()
  const [open, show] = useState(false)
  const [confirmation, type] = useState("")
  if (!data.site.demo && !data.sampleCount) return null
  return (
    <div id="demo-cleanup">
      <Panel title="Remove demonstration data" className="cleanup-panel">
        <p>
          There are <strong>{data.sampleCount} sample records</strong>, including simulated activity. Removing
          them also clears unchanged fictional profile fields and demo photos from your website settings.
        </p>
        <p>
          New submissions, personal edits to settings, and records marked as business data stay in place.
          Edits to records that still have a Sample label are removed. Keep verified listings and testimonials
          from their edit window first.
        </p>
        <Button variant="danger" onClick={() => show(true)}>
          Review cleanup
        </Button>
        <Modal title="Remove demo data permanently?" open={open} onClose={() => show(false)}>
          <p>
            Only sample records and unchanged fictional defaults will be removed. The demo label will turn
            off. This action cannot be undone.
          </p>
          <label className="field my-5">
            Type REMOVE DEMO to confirm
            <input value={confirmation} onChange={(e) => type(e.target.value)} autoComplete="off" />
          </label>
          <div className="actions">
            <Button variant="outline" onClick={() => show(false)}>
              Cancel
            </Button>
            <Button
              disabled={busy || confirmation !== "REMOVE DEMO"}
              variant="danger"
              onClick={async () => {
                if (await save({ action: "cleanup", table: "website_settings", data: confirmation }))
                  show(false)
              }}
            >
              Remove demo data
            </Button>
          </div>
        </Modal>
      </Panel>
    </div>
  )
}
function Rows({
  index,
  length,
  move,
  remove,
}: {
  index: number
  length: number
  move: (to: number) => void
  remove: () => void
}) {
  return (
    <div className="row-actions">
      <button type="button" disabled={!index} title="Move up" onClick={() => move(index - 1)}>
        <ArrowUp />
      </button>
      <button type="button" disabled={index === length - 1} title="Move down" onClick={() => move(index + 1)}>
        <ArrowDown />
      </button>
      <button type="button" title="Remove item" onClick={remove}>
        <Trash2 />
      </button>
    </div>
  )
}
function reorder<T>(values: T[], from: number, to: number) {
  const list = [...values]
  list.splice(to, 0, ...list.splice(from, 1))
  return list
}
export function SettingsManager({
  content = false,
  policies = false,
}: {
  content?: boolean
  policies?: boolean
}) {
  const { data, save, busy } = useAdmin()
  const { values: v, field: f, set, patch } = useFields(data.site.content)
  const [preview, show] = useState(false)
  const [uploads, count] = useState(0)
  const [schedule, hours] = useState(false)
  const [section, choose] = useState(content ? (policies ? "Policies" : "Homepage") : "Broker profile")
  const checks = readiness(data.site)
  const remaining = checks.filter((check) => !check.done)
  const dirty = JSON.stringify(v) !== JSON.stringify(data.site.content)
  const upload = (active: boolean) => count((c) => c + (active ? 1 : -1))
  const locations = Array.from(
    new Set(data.properties.filter((p) => p.published).flatMap((p) => [p.province, p.city, p.barangay])),
  ).sort()
  const site = { ...data.site, content: v }
  const groups = content
    ? ["Homepage", "Locations", "Services", "Brand colors", "Footer & SEO", "Policies"]
    : ["Broker profile", "Credentials", "Contacts", "Social links", "Office & hours"]
  const profile = section === "Broker profile"
  const photos = (key: "portrait" | "logo", title: string) => (
    <Assets
      images={v[key] ? [v[key]] : []}
      title={title}
      change={(urls) => set(key, urls[0] || "")}
      onBusy={upload}
    />
  )
  const active = (name: string) => (section === name ? undefined : "hidden")
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    await save({ action: "settings", table: "website_settings", data: v, version: data.site.updated_at })
  }
  return (
    <>
      <SectionHeader
        title={content ? "Website Content" : "Website Settings"}
        note={
          content
            ? "Edit how your business appears on the public website."
            : "Business identity, contact channels, credentials, and hours."
        }
      >
        <Button variant="outline" asChild>
          <a href="/" target="_blank" rel="noopener noreferrer">
            <ExternalLink />
            View site
          </a>
        </Button>
        <Button variant="outline" onClick={() => show(true)}>
          <Eye /> Preview
        </Button>
      </SectionHeader>
      <div className="cms-layout">
        <div className="cms-nav">
          {groups.map((name) => (
            <button aria-pressed={section === name} key={name} onClick={() => choose(name)}>
              {name}
            </button>
          ))}
          <Link href={content ? "/admin/settings" : "/admin/content"}>
            {content ? "Broker settings" : "Homepage & SEO"} <ExternalLink size={13} />
          </Link>
        </div>
        <div className="stack">
          <form
            className="admin-panel cms-editor"
            onSubmit={submit}
            onInvalidCapture={(e) => {
              const section = (e.target as HTMLElement).closest("[data-cms]")?.getAttribute("data-cms")
              if (section) choose(section)
            }}
          >
            {data.site.demo && (
              <p className="sample-note">
                Demo mode is on. Replace the sample details, then remove demo data in Settings before launch.
              </p>
            )}
            {!content ? (
              <>
                <div data-cms="Broker profile" hidden={!profile}>
                  <Group
                    title="Broker profile"
                    help="These details appear on the public website and brochures."
                  >
                    {f("business", "Business name", { placeholder: fields.business, required: true })}
                    {f("broker", "Broker name", { placeholder: fields.broker, required: true })}
                    {photos("logo", "Business logo")}
                    {photos("portrait", "Broker profile photo")}
                    {f("biography", "Biography", {
                      type: "textarea",
                      full: true,
                      placeholder: fields.biography,
                      rows: 5,
                    })}
                    {f("career", "Career background", { type: "textarea", full: true })}
                    {f("mission", "Mission and values", { type: "textarea", full: true })}
                  </Group>
                </div>
                <div className={active("Credentials")} data-cms="Credentials">
                  <Group
                    title="Credentials and achievements"
                    help="Enter verified credentials only. Leave optional registrations blank when they do not apply."
                  >
                    {f("license", "PRC license number", { placeholder: fields.license })}
                    {f("registration", "DHSUD registration (if applicable)", {
                      placeholder: fields.registration,
                    })}
                    {f("experience", "Years of experience", { placeholder: fields.experience })}
                    {f("sold", "Properties sold", { placeholder: fields.sold })}
                    {f("happy", "Happy clients", { placeholder: fields.happy })}
                    {f("areas", "Service areas", {
                      full: true,
                      type: "textarea",
                      placeholder: fields.areas,
                      hint: "Separate locations with commas.",
                    })}
                    {f("certifications", "Certifications", { type: "textarea", full: true })}
                    {f("expertise", "Areas of expertise", { type: "textarea", full: true })}
                  </Group>
                </div>
                <div className={active("Contacts")} data-cms="Contacts">
                  <Group title="Contact details">
                    {f("phone", "Phone number", { type: "tel", placeholder: fields.phone })}
                    {f("email", "Public email address", { type: "email", placeholder: fields.email })}
                    {f("office", "Office address", { full: true, placeholder: fields.office })}
                    {f("latitude", "Office latitude", {
                      type: "number",
                      min: -90,
                      max: 90,
                      step: 0.000001,
                      required: true,
                    })}
                    {f("longitude", "Office longitude", {
                      type: "number",
                      min: -180,
                      max: 180,
                      step: 0.000001,
                      required: true,
                    })}
                    <PinPicker point={v} change={patch} />
                  </Group>
                </div>
                <div className={active("Social links")} data-cms="Social links">
                  <Group
                    title="Social and messaging links"
                    help="Use full HTTPS links. Blank channels remain unavailable."
                  >
                    {f("facebook", "Facebook page", {
                      type: "url",
                      placeholder: fields.facebook,
                      full: true,
                    })}
                    {f("messenger", "Messenger link", {
                      type: "url",
                      placeholder: fields.messenger,
                      full: true,
                    })}
                    {f("whatsapp", "WhatsApp number", {
                      type: "tel",
                      placeholder: fields.whatsapp,
                      full: true,
                      hint: "Use the country code, for example +63.",
                    })}
                    {f("instagram", "Instagram link", {
                      type: "url",
                      placeholder: fields.instagram,
                      full: true,
                    })}
                    {f("tiktok", "TikTok link", { type: "url", placeholder: fields.tiktok, full: true })}
                  </Group>
                </div>
                <div className={active("Office & hours")} data-cms="Office & hours">
                  <Group
                    title="Business hours"
                    help="Use this field for your public office hours. The booking schedule is managed separately."
                  >
                    {f("hours_label", "Public hours", { full: true })}
                  </Group>
                  <Button type="button" variant="outline" onClick={() => hours(true)}>
                    Set booking availability
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className={active("Homepage")} data-cms="Homepage">
                  <Group
                    title="Homepage"
                    help="The first image opens the slideshow. Use a wide photograph with space on the left."
                  >
                    {f("headline", "Headline", { full: true, type: "textarea", rows: 2, required: true })}
                    {f("intro", "Supporting text", { type: "textarea", full: true })}
                    <Assets
                      images={v.hero}
                      title="Hero photos"
                      change={(urls) => set("hero", urls)}
                      onBusy={upload}
                      limit={8}
                      cover
                    />
                  </Group>
                  <h3>Featured properties</h3>
                  <p className="note">
                    Star a published listing to feature it. The six most recent starred listings appear on the
                    homepage. Changes here take effect immediately.
                  </p>
                  <div className="featured-editor">
                    {data.properties
                      .filter((p) => p.published)
                      .map((p) => (
                        <button
                          type="button"
                          aria-pressed={p.featured}
                          key={p.id}
                          disabled={busy}
                          onClick={() =>
                            save({ table: "properties", action: "feature", id: p.id, version: p.updated_at })
                          }
                        >
                          <Star size={16} fill={p.featured ? "#c5a572" : "none"} />
                          {p.title}
                        </button>
                      ))}
                  </div>
                </div>
                <div className={active("Locations")} data-cms="Locations">
                  <Group
                    title="Featured locations"
                    help="Choose a location from your inventory. The first listing photo appears if you leave the location photo blank."
                  >
                    {v.locations.map((location, i) => (
                      <div key={i} className="cms-item span-full">
                        <div className="cms-item-line">
                          <label className="field">
                            Location {i + 1}
                            <select
                              value={location.name}
                              required
                              onChange={(e) =>
                                set(
                                  "locations",
                                  v.locations.map((l, index) =>
                                    index === i ? { ...l, name: e.target.value } : l,
                                  ),
                                )
                              }
                            >
                              <option value="">Select location</option>
                              {Array.from(new Set([...locations, location.name].filter(Boolean))).map(
                                (place) => (
                                  <option key={place}>{place}</option>
                                ),
                              )}
                            </select>
                          </label>
                          <Rows
                            index={i}
                            length={v.locations.length}
                            move={(to) => set("locations", reorder(v.locations, i, to))}
                            remove={() =>
                              set(
                                "locations",
                                v.locations.filter((_, index) => index !== i),
                              )
                            }
                          />
                        </div>
                        <Assets
                          title="Location photo"
                          images={location.image ? [location.image] : []}
                          onBusy={upload}
                          change={(urls) =>
                            set(
                              "locations",
                              v.locations.map((l, index) =>
                                index === i ? { ...l, image: urls[0] || "" } : l,
                              ),
                            )
                          }
                        />
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      disabled={v.locations.length >= 12}
                      onClick={() => set("locations", [...v.locations, { name: "", image: "" }])}
                    >
                      <Plus />
                      Add location
                    </Button>
                  </Group>
                </div>
                <div className={active("Services")} data-cms="Services">
                  <Group title="Services" help="These items appear in the Why Work With Me section.">
                    {v.services.map((service, i) => (
                      <div className="cms-item span-full" key={i}>
                        <div className="cms-item-line">
                          <label className="field">
                            Service title
                            <input
                              required
                              value={service.title}
                              onChange={(e) =>
                                set(
                                  "services",
                                  v.services.map((s, j) => (i === j ? { ...s, title: e.target.value } : s)),
                                )
                              }
                            />
                          </label>
                          <Rows
                            index={i}
                            length={v.services.length}
                            remove={() =>
                              set(
                                "services",
                                v.services.filter((_, j) => i !== j),
                              )
                            }
                            move={(to) => set("services", reorder(v.services, i, to))}
                          />
                        </div>
                        <label className="field">
                          Description
                          <textarea
                            value={service.detail}
                            onChange={(e) =>
                              set(
                                "services",
                                v.services.map((s, j) => (i === j ? { ...s, detail: e.target.value } : s)),
                              )
                            }
                          />
                        </label>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      disabled={v.services.length >= 12}
                      onClick={() => set("services", [...v.services, { title: "", detail: "" }])}
                    >
                      <Plus />
                      Add service
                    </Button>
                  </Group>
                </div>
                <div className={active("Brand colors")} data-cms="Brand colors">
                  <Group
                    title="Brand colors"
                    help="Choose a dark primary color for readable white text. Check the preview for contrast."
                  >
                    {f("primary", "Primary color", { type: "color", hint: v.primary })}
                    {f("accent", "Accent color", { type: "color", hint: v.accent })}
                    {f("background", "Page background", { type: "color", hint: v.background })}
                  </Group>
                </div>
                <div className={active("Footer & SEO")} data-cms="Footer & SEO">
                  <Group title="Footer and search previews">
                    {f("footer", "Footer introduction", { full: true, type: "textarea" })}
                    {f("seo_title", "Homepage SEO title", { full: true, required: true })}
                    {f("seo_description", "SEO description", { full: true, type: "textarea" })}
                  </Group>
                </div>
                <div className={active("Policies")} data-cms="Policies">
                  <Group
                    title="Legal pages"
                    help="Replace the template language with reviewed policies before launch."
                  >
                    {f("privacy", "Privacy policy", { full: true, type: "textarea", rows: 12 })}
                    {f("terms", "Terms and conditions", { full: true, type: "textarea", rows: 12 })}
                  </Group>
                </div>
              </>
            )}
            <div className="cms-save">
              <Button disabled={busy || uploads > 0}>
                <Check /> Save website changes
              </Button>
            </div>
          </form>
          {!content && (
            <>
              <Panel title="Launch checklist" className="launch-panel">
                <p className="note">
                  {remaining.length
                    ? "Search indexing is off until all five steps are saved."
                    : "Search indexing is enabled. Check the public pages and confirm your information before sharing."}
                </p>
                <ul>
                  {checks.map(({ title, done, section: target }) => (
                    <li key={target}>
                      <span className={done ? "checked" : ""}>
                        {done ? (
                          <Check size={14} aria-label="Complete" />
                        ) : (
                          <span className="sr-only">To do</span>
                        )}
                      </span>
                      {done ? (
                        title
                      ) : target === "Cleanup" ? (
                        <a className="text-link" href="#demo-cleanup">
                          {title}
                        </a>
                      ) : target === "Policies" ? (
                        <Link className="text-link" href="/admin/content?open=policies">
                          {title}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="text-link"
                          onClick={() => {
                            choose(target)
                            document.querySelector(".cms-editor")?.scrollIntoView({ block: "start" })
                          }}
                        >
                          {title}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="note">
                  Also check your portrait, logo, homepage photos, map pin, and availability. Verify every
                  public claim and replace any sample photography.
                </p>
              </Panel>
              <Panel title="Connections">
                <div className="connections">
                  <div>
                    Database and sign-in <strong>{data.local ? "Local SQLite demo" : "Supabase"}</strong>
                  </div>
                  <div>
                    Media storage <strong>{data.local ? "Local private files" : "Supabase Storage"}</strong>
                  </div>
                  <div>
                    Broker email alerts{" "}
                    <strong>{data.emailConfigured ? "Resend configured" : "Not configured"}</strong>
                  </div>
                </div>
                <p className="note">
                  Server credentials and notification recipients are managed through environment variables.
                  The public email above is for visitors.
                </p>
              </Panel>
              {dirty && data.site.demo ? (
                <p className="sample-note">Save your website changes before removing demo data.</p>
              ) : (
                <Cleanup />
              )}
            </>
          )}
        </div>
      </div>
      <Modal title="Booking availability" open={schedule} onClose={() => hours(false)}>
        <Availability close={() => hours(false)} />
      </Modal>
      <Modal
        title="Website preview · Unsaved changes"
        open={preview}
        onClose={() => show(false)}
        className="site-preview"
        wide
      >
        <div
          inert
          className="public-site"
          style={{ "--navy": v.primary, "--gold": v.accent, "--paper": v.background } as React.CSSProperties}
        >
          <div className="preview-logo">
            <Brand content={v} />
          </div>
          <Hero content={v} locations={locations} />
          <section className="wrap section-pad">
            <h2 className="mb-5">Featured Properties</h2>
            <PropertyGrid properties={data.properties.filter((p) => p.published && p.featured).slice(0, 3)} />
          </section>
          <Broker site={site} />
          <Services content={v} />
          <Locations content={v} properties={data.properties.filter((p) => p.published)} />
        </div>
      </Modal>
    </>
  )
}
