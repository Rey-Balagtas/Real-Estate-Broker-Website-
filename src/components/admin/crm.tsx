"use client"
import Link from "next/link"
import { useState } from "react"
import { ArrowUpRight, Columns3, GripVertical, Mail, Pencil, Phone, Plus, Search } from "lucide-react"
import {
  clientStatuses,
  sellerStatuses,
  stages,
  type Client,
  type Lead,
  type Seller,
  type Stage,
} from "@/lib/domain"
import { clockTime, cn, inquiryReference, manilaDay, money, prettyDate } from "@/lib/utils"
import { Button } from "../ui/button"
import { Photo } from "../ui/media"
import { Modal } from "../ui/modal"
import { useAdmin } from "./context"
import { EditorActions, Group, useFields, useLinked } from "./fields"
import { Badge, Sample, SectionHeader } from "./workspace"
import { RecordTable } from "./table"

function ContactTools({ person }: { person?: Client | Lead }) {
  if (!person) return null
  return (
    <div className="contact-tools actions">
      <Sample demo={person.demo} />
      {person.phone && (
        <a className="plain-action" href={"tel:" + person.phone.replace(/[^+0-9]/g, "")}>
          <Phone size={16} />
          {person.phone}
        </a>
      )}
      {person.email && (
        <a className="plain-action" href={"mailto:" + person.email}>
          <Mail size={16} />
          {person.email}
        </a>
      )}
    </div>
  )
}
function SellerReview({ record: s }: { record: Seller }) {
  const { save, busy } = useAdmin()
  return (
    <div className="private-submission">
      <div className="section-row">
        <h3>Private seller submission</h3>
        <Badge value={s.status} />
      </div>
      <strong>
        {s.type} · {s.location}
      </strong>
      <p>
        {money(s.expected_price)} expected · {s.lot_area} m² lot · {s.floor_area} m² floor
      </p>
      <p>Preferred contact via {s.contact_method}</p>
      <p className="whitespace-pre-line">{s.description}</p>
      <div className="submission-images">
        {s.photos.map((photo, i) => (
          <a key={photo} href={photo} target="_blank" rel="noopener noreferrer">
            <Photo src={photo} alt={"Private seller photo " + (i + 1)} sizes="140px" />
          </a>
        ))}
      </div>
      <label className="field">
        Review status
        <select
          disabled={busy}
          value={s.status}
          onChange={(e) =>
            save({ table: "seller_submissions", action: "review", id: s.id, data: e.target.value })
          }
        >
          {sellerStatuses.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <p className="note">Reviewing or accepting a submission never publishes a listing.</p>
    </div>
  )
}
function History({ lead, client }: { lead?: Lead; client?: Client }) {
  const { data } = useAdmin()
  if (!lead && !client) return null
  function included(row: { lead_id: string | null; client_id: string | null }) {
    return lead ? row.lead_id === lead.id : row.client_id === client?.id
  }
  const inquiries = data.inquiries.filter(included)
  const visits = data.appointments.filter(included)
  const sellers = data.sellers.filter(included)
  const interests = client ? data.leads.filter((l) => l.client_id === client.id) : []
  return (
    <div className="history">
      {sellers.map((s) => (
        <SellerReview key={s.id} record={s} />
      ))}
      {lead && Object.keys(lead.preferences).length > 0 && (
        <section>
          <h3>Submitted preferences</h3>
          <dl className="lead-facts">
            {Object.entries(lead.preferences).map(([key, value]) => (
              <div key={key}>
                <dt>{key.replaceAll("_", " ")}</dt>
                <dd>
                  {typeof value === "number" && ["budget", "expected_price"].includes(key)
                    ? money(value)
                    : Array.isArray(value)
                      ? value.join(", ")
                      : String(value || "Flexible")}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {interests.length > 0 && (
        <section>
          <h3>Leads and interests</h3>
          {interests.map((l) => (
            <Link key={l.id} className="history-row" href={"/admin/leads?open=" + l.id}>
              {l.property_label || l.source} · {l.stage} <ArrowUpRight size={15} />
            </Link>
          ))}
        </section>
      )}
      <section>
        <h3>Inquiry history</h3>
        {inquiries.length ? (
          inquiries.map((q) => (
            <div key={q.id} className="history-row">
              <div>
                <strong>{q.source}</strong> · {prettyDate(q.created_at)} · Ref {inquiryReference(q.id)}
              </div>
              {q.property_label && <p>{q.property_label}</p>}
              <p className="whitespace-pre-line">{q.message}</p>
              <small>Email notification · {q.delivery}</small>
            </div>
          ))
        ) : (
          <p className="note">No inquiries linked yet.</p>
        )}
      </section>
      <section>
        <h3>Appointment history</h3>
        {visits.length ? (
          visits.map((a) => (
            <Link className="history-row" href={"/admin/appointments?open=" + a.id} key={a.id}>
              {a.kind} · {prettyDate(a.day)} at {clockTime(a.slot)} · {a.status} <ArrowUpRight size={15} />
            </Link>
          ))
        ) : (
          <p className="note">No appointments linked yet.</p>
        )}
      </section>
    </div>
  )
}
const contact = {
  name: "",
  email: "",
  phone: "",
  source: "Referral",
  notes: "",
  follow_up: "",
  last_contact: "",
}
function LeadEditor({ item, close }: { item?: Lead; close: () => void }) {
  const { save } = useAdmin(),
    { propertyOptions, clientOptions } = useLinked()
  const { field: f, values: v } = useFields(
    item ?? { ...contact, stage: stages[0], client_id: "", property_id: "", preferences: {} },
  )
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (
      await save({
        action: "save",
        table: "leads",
        id: item?.id,
        version: item?.updated_at,
        data: { ...v, client_id: v.client_id || null, property_id: v.property_id || null },
      })
    )
      close()
  }
  return (
    <form className="editor" onSubmit={submit}>
      <ContactTools person={item} />
      <History lead={item} />
      <Group title="Lead details">
        {f("name", "Name", { required: true })}
        {f("source", "Lead source", { required: true })}
        {f("phone", "Phone", { type: "tel" })}
        {f("email", "Email", { type: "email" })}
        {f("client_id", "Client", { options: clientOptions, empty: "Unlinked" })}
        {f("property_id", "Interested property", { options: propertyOptions, empty: "General inquiry" })}
        {f("stage", "Sales stage", { options: stages })}
        {f("follow_up", "Follow-up date", { type: "date" })}
        {f("last_contact", "Last contact", { type: "date" })}
        {f("notes", "Private notes", { type: "textarea", full: true })}
      </Group>
      {item?.client_id && (
        <Link className="text-link" href={"/admin/clients?open=" + item.client_id}>
          Open client record <ArrowUpRight />
        </Link>
      )}
      <EditorActions table="leads" record={item} onClose={close} remove />
    </form>
  )
}
function ClientEditor({ item, close }: { item?: Client; close: () => void }) {
  const { save } = useAdmin()
  const { propertyOptions } = useLinked()
  const {
    field: f,
    values: v,
    set,
  } = useFields(
    item ?? {
      ...contact,
      status: clientStatuses[1],
      location: "",
      budget: 0,
      preferences: "",
      interests: [] as string[],
    },
  )
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (await save({ action: "save", table: "clients", id: item?.id, version: item?.updated_at, data: v }))
      close()
  }
  return (
    <form className="editor" onSubmit={submit}>
      <ContactTools person={item} />
      <Group title="Client details" help="Enter a phone number, an email address, or both.">
        {f("name", "Client name", { required: true })}
        {f("status", "Assigned status", { options: clientStatuses })}
        {f("phone", "Phone number", { type: "tel" })}
        {f("email", "Email address", { type: "email" })}
        {f("location", "Preferred location")}
        {f("budget", "Budget (₱)", { type: "number", required: true })}
        {f("preferences", "Property preferences", { type: "textarea", full: true })}
        <fieldset className="interest-options span-full">
          <legend>Interested properties</legend>
          <div>
            {propertyOptions.map(([id, label]) => (
              <label className="check" key={id}>
                <input
                  type="checkbox"
                  checked={v.interests.includes(id)}
                  onChange={(e) =>
                    set(
                      "interests",
                      e.target.checked ? [...v.interests, id] : v.interests.filter((v) => v !== id),
                    )
                  }
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        {f("source", "Lead source", { required: true })}
        {f("follow_up", "Next follow-up", { type: "date" })}
        {f("last_contact", "Last contact", { type: "date" })}
        {f("notes", "Private notes", { type: "textarea", full: true })}
      </Group>
      <History client={item} />
      <EditorActions record={item} table="clients" onClose={close} remove />
    </form>
  )
}
function Follow({ date }: { date: string }) {
  return <span className={cn(date && date < manilaDay() && "error-text")}>{prettyDate(date)}</span>
}
export function Clients({ openId }: { openId?: string }) {
  const { data } = useAdmin()
  const [id, edit] = useState(openId || "")
  const current = data.clients.find((c) => c.id === id)
  return (
    <>
      <SectionHeader title="Clients" note="Contact details, preferences, private notes, and history.">
        <Button onClick={() => edit("new")}>
          <Plus />
          Add client
        </Button>
      </SectionHeader>
      <RecordTable
        rows={data.clients}
        name="clients"
        filters={clientStatuses}
        group={(c) => c.status}
        exportRow={(c) => ({
          ...c,
          interests: c.interests
            .map((id) => data.properties.find((p) => p.id === id)?.reference || "Removed")
            .join(", "),
        })}
        columns={[
          {
            title: "Client",
            value: (c) => c.name,
            render: (c) => (
              <>
                <button className="record-link" onClick={() => edit(c.id)}>
                  {c.name}
                </button>{" "}
                <Sample demo={c.demo} />
                <small>{c.email}</small>
              </>
            ),
          },
          { title: "Phone", value: (c) => c.phone },
          { title: "Location", value: (c) => c.location },
          { title: "Budget", value: (c) => c.budget, render: (c) => (c.budget ? money(c.budget) : "—") },
          { title: "Follow-up", value: (c) => c.follow_up, render: (c) => <Follow date={c.follow_up} /> },
          { title: "Status", value: (c) => c.status, render: (c) => <Badge value={c.status} /> },
        ]}
        action={(c) => (
          <button title="Open client" onClick={() => edit(c.id)}>
            <Pencil />
          </button>
        )}
      />
      <Modal open={!!id} title={current ? "Client profile" : "Add client"} wide onClose={() => edit("")}>
        <ClientEditor item={current} key={id} close={() => edit("")} />
      </Modal>
    </>
  )
}
export function Leads({
  openId,
  filter,
  pipeline = false,
}: {
  openId?: string
  filter?: string
  pipeline?: boolean
}) {
  const { data } = useAdmin()
  const [id, edit] = useState(openId || "")
  const current = data.leads.find((l) => l.id === id)
  const [sellers, onlySellers] = useState(false)
  const byLead = new Map<string, typeof data.inquiries>()
  for (const q of data.inquiries) {
    if (q.lead_id) byLead.set(q.lead_id, [...(byLead.get(q.lead_id) ?? []), q])
  }
  const references = (leadId: string) =>
    (byLead.get(leadId) ?? []).map((q) => inquiryReference(q.id)).join(" / ")
  const sellerIds = new Set(data.sellers.map((s) => s.lead_id))
  const rows = sellers ? data.leads.filter((l) => sellerIds.has(l.id)) : data.leads
  return (
    <>
      <SectionHeader
        title={pipeline ? "Sales Pipeline" : "Leads"}
        note={
          pipeline
            ? "Drag a card to change stages, or choose a stage on the card."
            : "Search by name, contact details, or the reference on a visitor’s receipt."
        }
      >
        {!pipeline && (
          <Button variant="outline" asChild>
            <Link href="/admin/pipeline">
              <Columns3 />
              Pipeline
            </Link>
          </Button>
        )}
        <Button onClick={() => edit("new")}>
          <Plus />
          Add lead
        </Button>
      </SectionHeader>
      {pipeline ? (
        <Pipeline rows={rows} edit={edit} />
      ) : (
        <>
          <div className="lead-switch">
            <div className="segments">
              <button aria-pressed={!sellers} onClick={() => onlySellers(false)}>
                All leads
              </button>
              <button aria-pressed={sellers} onClick={() => onlySellers(true)}>
                Seller submissions ({data.sellers.length})
              </button>
            </div>
          </div>
          <RecordTable
            rows={rows}
            name="leads"
            initial={filter}
            filters={stages}
            filterLabel="All stages"
            group={(l) => l.stage}
            exportRow={(l) => ({
              ...l,
              references: references(l.id),
              inquiry: (byLead.get(l.id) ?? []).map((q) => q.message).join(" / "),
            })}
            columns={[
              {
                title: "Name",
                value: (l) => l.name,
                render: (l) => (
                  <>
                    <button className="record-link" onClick={() => edit(l.id)}>
                      {l.name}
                    </button>{" "}
                    <Sample demo={l.demo} />
                    <small>{l.phone || l.email}</small>
                  </>
                ),
              },
              {
                title: "Inquiry",
                value: (l) => l.source + " " + references(l.id),
                render: (l) => (
                  <>
                    {l.source}
                    {references(l.id) && <small>Ref {references(l.id)}</small>}
                    <small>
                      {l.property_label || data.sellers.find((s) => s.lead_id === l.id)?.location}
                    </small>
                  </>
                ),
              },
              { title: "Stage", value: (l) => l.stage, render: (l) => <Badge value={l.stage} /> },
              { title: "Follow-up", value: (l) => l.follow_up, render: (l) => <Follow date={l.follow_up} /> },
              { title: "Received", value: (l) => l.created_at, render: (l) => prettyDate(l.created_at) },
            ]}
            action={(l) => (
              <button title="Review lead" onClick={() => edit(l.id)}>
                <Pencil />
              </button>
            )}
          />
        </>
      )}
      <Modal
        open={!!id}
        title={current ? "Lead · " + current.name : "Add lead"}
        wide
        onClose={() => edit("")}
      >
        <LeadEditor item={current} key={id} close={() => edit("")} />
      </Modal>
    </>
  )
}
function Pipeline({ rows, edit }: { rows: Lead[]; edit: (id: string) => void }) {
  const { save, busy } = useAdmin()
  const [query, search] = useState("")
  const [over, hover] = useState("")
  const [scope, filter] = useState("All")
  const matches = rows.filter(
    (l) =>
      (scope === "All" || l.demo === (scope === "Sample")) &&
      [l.name, l.email, l.phone, l.property_label, l.source]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  function move(id: string, stage: Stage) {
    const lead = rows.find((l) => l.id === id)
    if (lead && lead.stage !== stage)
      void save({ action: "stage", table: "leads", id: lead.id, data: stage, version: lead.updated_at })
  }
  return (
    <>
      <div className="pipeline-tools">
        <label className="admin-search">
          <Search size={17} />
          <input
            type="search"
            placeholder="Search leads…"
            aria-label="Search leads"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select
          className="admin-select"
          aria-label="Data source"
          value={scope}
          onChange={(e) => filter(e.target.value)}
        >
          <option>All</option>
          <option>Business</option>
          <option>Sample</option>
        </select>
      </div>
      <div className="pipeline" tabIndex={0} role="region" aria-label="Sales stages">
        {stages.map((stage) => {
          const cards = matches.filter((l) => l.stage === stage)
          return (
            <section
              className={cn("stage-column", over === stage && "drop-target")}
              key={stage}
              onDragOver={(e) => {
                e.preventDefault()
                hover(stage)
              }}
              onDragLeave={() => hover("")}
              onDrop={(e) => {
                e.preventDefault()
                hover("")
                move(e.dataTransfer.getData("text/plain"), stage)
              }}
            >
              <h2>
                {stage}
                <span>{cards.length}</span>
              </h2>
              {cards.map((l) => (
                <article
                  className="pipeline-card"
                  key={l.id}
                  draggable={!busy}
                  onDragEnd={() => hover("")}
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", l.id)}
                >
                  <button className="record-link" onClick={() => edit(l.id)}>
                    {l.name}
                    <GripVertical size={15} />
                  </button>
                  <p>{l.property_label || l.source}</p>
                  <Sample demo={l.demo} />
                  {l.follow_up && (
                    <small>
                      Follow up · <Follow date={l.follow_up} />
                    </small>
                  )}
                  <select
                    disabled={busy}
                    aria-label={"Stage for " + l.name}
                    className="admin-select"
                    value={l.stage}
                    onChange={(e) => move(l.id, e.target.value as Stage)}
                  >
                    {stages.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </article>
              ))}
            </section>
          )
        })}
      </div>
    </>
  )
}
