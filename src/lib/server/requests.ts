import { labelOf, place } from "../utils"
import type { Property, Client, Lead, TrackingEvent, Appointment } from "../domain"
import type { RequestData } from "../validation"
import { type Database, insert, activity, now, AppError } from "./sql"
import { findPublic } from "./properties"
import { ensureAvailable } from "./appointments"
import { emailEnabled } from "./env"

const sources = {
  match: "Property match",
  contact: "Contact form",
  booking: "Booking",
  inquiry: "Property inquiry",
  seller: "Seller submission",
}
export function bookable(p: Property) {
  return ["Available", "Under Negotiation"].includes(p.status)
}
export async function track(
  db: Database,
  event: TrackingEvent["event"],
  visitor: string,
  path: string,
  p?: Property,
) {
  const row: TrackingEvent = {
    id: crypto.randomUUID(),
    event,
    visitor,
    path,
    property_id: p?.id ?? null,
    location: p?.city || "",
    category: p?.type || "",
    created_at: now(),
    demo: false,
  }
  await insert(db, "analytics", row)
}
export async function receiveOnce(db: Database, data: RequestData, photos: string[], requestHash?: string) {
  const inquiryId = crypto.randomUUID()
  if (requestHash) {
    const claimed = await db.query(
      "insert into submission_receipts(request_hash,inquiry_id) values ($1,$2) on conflict(request_hash) do nothing returning inquiry_id",
      [requestHash, inquiryId],
    )
    if (!claimed.length) {
      const [previous] = await db.query<{ id: string; delivery: string; property_label: string }>(
        "select i.id,i.delivery,i.property_label from submission_receipts r join inquiries i on i.id=r.inquiry_id where r.request_hash=$1",
        [requestHash],
      )
      if (!previous) throw new AppError("Please retry this request.", 409)
      return { duplicate: true as const, previous }
    }
  }
  return { duplicate: false as const, details: await receive(db, data, photos, inquiryId) }
}
export async function receive(
  db: Database,
  data: RequestData,
  photos: string[] = [],
  inquiryId = crypto.randomUUID(),
) {
  const { action, phone, name, email } = data
  const created_at = now()
  const base = () => ({ id: crypto.randomUUID(), created_at, updated_at: created_at, demo: false })
  const booking = action === "booking" ? data.booking : null
  const seller = action === "seller" ? data.seller : null
  const match = action === "match" ? data.match : null
  if (booking) await ensureAvailable(db, booking)
  const property =
    data.property_id && ["inquiry", "booking", "match"].includes(action)
      ? await findPublic(db, data.property_id)
      : undefined
  if (booking && property && !bookable(property))
    throw new AppError("That property is not available for a viewing.", 409)
  const property_id = property?.id ?? null,
    property_label = property ? labelOf(property) : ""
  const source = sources[action]
  const preferences: Lead["preferences"] =
    match ??
    (seller
      ? {
          type: seller.type,
          location: seller.location,
          expected_price: seller.expected_price,
          contact_method: seller.contact_method,
        }
      : property
        ? { type: property.type, location: place(property), budget: property.price }
        : {})
  const [existing] = await db.query<Client>(
    "select * from clients where email=$1 and phone=$2 and not demo order by created_at limit 1",
    [email, phone],
  )
  const client: Client = existing ?? {
    ...base(),
    name,
    email,
    phone,
    source,
    location: match?.location || seller?.location || property?.city || "",
    budget: match?.budget || seller?.expected_price || property?.price || 0,
    interests: property_id ? [property_id] : [],
    preferences: Object.entries(preferences)
      .map(([k, v]) => k + " = " + String(v))
      .join("\n"),
    status: "Prospect",
    notes: "",
    last_contact: "",
    follow_up: "",
  }
  if (!existing) await insert(db, "clients", client)
  const links = { property_id, property_label, client_id: client.id }
  const lead: Lead = {
    ...base(),
    ...links,
    name,
    email,
    phone,
    source,
    stage: "New Lead",
    notes: "",
    follow_up: "",
    last_contact: "",
    preferences,
  }
  await insert(db, "leads", lead)
  const message = [
    booking ? [booking.kind, booking.day, booking.slot + " PHT"].join(" • ") : "",
    seller?.description,
    match ? "Personalized property assistance requested." : "",
    data.message,
  ]
    .filter(Boolean)
    .join("\n")
  await insert(db, "inquiries", {
    ...links,
    id: inquiryId,
    lead_id: lead.id,
    source,
    message,
    demo: false,
    created_at,
    delivery: emailEnabled() ? "Pending" : "Not configured",
  })
  if (booking) {
    const appointment: Appointment = {
      ...base(),
      ...booking,
      ...links,
      lead_id: lead.id,
      name,
      email,
      phone,
      status: "Requested",
      notes: data.message,
    }
    await insert(db, "appointments", appointment)
  }
  if (seller) {
    await insert(db, "seller_submissions", {
      id: crypto.randomUUID(),
      ...seller,
      lead_id: lead.id,
      client_id: client.id,
      photos,
      status: "Pending",
      demo: false,
      created_at,
    })
  }
  await activity(db, source + " from " + name + (property ? " for " + property.reference : ""))
  await track(db, booking ? "booking" : "inquiry", data.visitor || "untracked", "/" + action, property)
  return { id: inquiryId, source, property_label, leadId: lead.id, booking }
}
