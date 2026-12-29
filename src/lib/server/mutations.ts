import { z } from "zod"
import { type Appointment, type Client, type Dated, type Lead, type Listing, type Task } from "../domain"
import {
  appointmentSchema,
  clientSchema,
  commissionSchema,
  contentSchema,
  hoursSchema,
  leadSchema,
  mutationSchema,
  propertySchema,
  reviewSchema,
  stageSchema,
  taskSchema,
  testimonialSchema,
} from "../validation"
import { labelOf, slugify } from "../utils"
import { activity, AppError, insert, now, update, type Database, type Row } from "./sql"
import { adminProperties, saveListing } from "./properties"
import { checkAssets } from "./media"
import { ensureAvailable } from "./appointments"
import { clearSamples, getSite } from "./site"

type Change = z.infer<typeof mutationSchema>
const messages: Partial<Record<Change["action"], string>> = {
  delete: "Deleted",
  archive: "Archived",
  duplicate: "Duplicated as draft",
  stage: "Updated sales stage",
  toggle: "Updated task",
  review: "Recorded seller review",
  feature: "Updated featured status",
  publish: "Updated visibility",
  convert: "Moved to business records",
}
function stale() {
  throw new AppError("This record was changed in another window. Refresh before editing it again.", 409)
}
async function settings(db: Database, { action, data, version }: Change) {
  if (action === "cleanup") {
    if (data !== "REMOVE DEMO") throw new AppError("Type REMOVE DEMO to confirm.")
    const count = await clearSamples(db)
    return { message: "Removed " + count + " sample records. Your business records were kept." }
  }
  const site = await getSite(db, true)
  if (version && version !== site.updated_at) stale()
  if (action === "settings") {
    const content = contentSchema.parse(data)
    await checkAssets(db, [
      content.logo,
      content.portrait,
      ...content.hero,
      ...content.locations.map((l) => l.image),
    ])
    await update(db, "website_settings", "site", { content, updated_at: now() })
  } else if (action === "hours") {
    const hours = hoursSchema.parse(data)
    await update(db, "website_settings", "site", { hours, updated_at: now() })
  } else throw new AppError("Unsupported settings change.")
  const message = action === "hours" ? "Booking availability saved" : "Website settings saved"
  await activity(db, message)
  return { message }
}
async function propertyMutation(db: Database, change: Change, record?: Dated) {
  const { action, data } = change
  const current = record ? (await adminProperties(db, { id: record.id }))[0] : undefined
  if (action === "duplicate" && current) {
    const reference = "RE-" + crypto.randomUUID().slice(0, 8).toUpperCase()
    const item: Listing = {
      ...current,
      id: crypto.randomUUID(),
      reference,
      title: (current.title + " (copy)").slice(0, 180),
      slug: slugify(reference + " " + current.title),
      published: false,
      status: "Draft",
      featured: false,
      created_at: now(),
      updated_at: now(),
    }
    await saveListing(db, item)
    return item
  }
  if (action === "save") {
    const fields = propertySchema.parse(data)
    await checkAssets(db, [...fields.images, ...fields.plans])
    const item: Listing = {
      ...fields,
      id: record?.id || crypto.randomUUID(),
      slug: current?.slug || slugify(fields.title + " " + fields.reference),
      created_at: record?.created_at || now(),
      updated_at: now(),
      demo: record?.demo ?? false,
    }
    await saveListing(db, item, !!record)
    return item
  }
  if (!current) throw new AppError("Choose a listing.")
  if (action === "feature")
    await update(db, "properties", current.id, { featured: !current.featured, updated_at: now() })
  else if (action === "archive")
    await update(db, "properties", current.id, {
      published: false,
      featured: false,
      status: "Archived",
      updated_at: now(),
    })
  else if (action === "publish") {
    if (!current.published && !current.images.length) throw new AppError("Upload a photo before publishing.")
    if (!current.published && ["Draft", "Archived"].includes(current.status))
      throw new AppError("Edit the listing and select an active status first.")
    await update(db, "properties", current.id, { published: !current.published, updated_at: now() })
  } else throw new AppError("Unsupported listing change.")
  return current
}
async function propertyLabel(
  db: Database,
  id: string | null,
  current?: { property_label: string; property_id: string | null },
) {
  if (!id) return current && !current.property_id ? current.property_label : ""
  const [p] = await db.query<{ title: string; reference: string }>(
    "select title,reference from properties where id=$1",
    [id],
  )
  if (!p) throw new AppError("Choose a valid property.")
  return labelOf(p)
}
async function fieldsFor(db: Database, { table, data }: Change, record?: Dated): Promise<Row> {
  switch (table) {
    case "clients":
      return clientSchema.parse(data)
    case "commissions":
      return commissionSchema.parse(data)
    case "tasks":
      return taskSchema.parse(data)
    case "testimonials": {
      const value = testimonialSchema.parse(data)
      await checkAssets(db, [value.photo])
      return value
    }
    case "leads": {
      const value = leadSchema.parse(data)
      return {
        ...value,
        property_label: await propertyLabel(db, value.property_id, record as Lead | undefined),
      }
    }
    case "appointments": {
      const value = appointmentSchema.parse(data)
      const old = record as Appointment | undefined
      const active = ["Requested", "Approved"].includes(value.status)
      if (
        active &&
        old?.status !== value.status &&
        Date.parse(value.day + "T" + value.slot + ":00+08:00") <= Date.now()
      )
        throw new AppError("Choose a future date and time to confirm a booking.")
      if (active && !value.property_id && value.kind === "In-person viewing" && (!old || old.property_id))
        throw new AppError("Select a property to view.")
      if (
        active &&
        (!old ||
          !["Requested", "Approved"].includes(old.status) ||
          old.day !== value.day ||
          old.slot !== value.slot)
      ) {
        await ensureAvailable(db, value, record?.id)
      }
      if (old?.lead_id && value.status === "Approved") {
        await db.query(
          "update leads set stage='Viewing Scheduled',updated_at=$1 where id=$2 and stage in ('New Lead','Contacted','Interested')",
          [now(), old.lead_id],
        )
      }
      return {
        ...value,
        lead_id: old?.lead_id || null,
        property_label: await propertyLabel(db, value.property_id, old),
      }
    }
    default:
      throw new AppError("This record cannot be edited directly.")
  }
}

export async function mutate(db: Database, payload: unknown) {
  const change = mutationSchema.parse(payload)
  const { action, id, data, table, version } = change
  if (table === "website_settings") return settings(db, change)
  // table is a closed enum. Lock the row before checking its version or toggling a value.
  let record: Dated | undefined
  if (id) {
    await db.query("update " + table + " set id=id where id=$1", [id])
    ;[record] = await db.query<Dated>("select * from " + table + " where id=$1", [id])
    if (!record) throw new AppError("That record no longer exists.", 404)
    if (version && version !== record.updated_at) stale()
  } else if (action !== "save") throw new AppError("Choose a record first.")
  let resultId = id || crypto.randomUUID()
  let demo = record?.demo ?? false
  if (action === "delete" && record) {
    if (!["properties", "tasks", "commissions", "testimonials", "clients", "leads"].includes(table))
      throw new AppError("Use the status controls to retain a record of this request.")
    if (
      table === "clients" &&
      (await db.query("select id from leads where client_id=$1 limit 1", [id!])).length
    )
      throw new AppError("This client has linked leads. Mark the client inactive to retain the history.")
    if (
      table === "leads" &&
      (await db.query("select id from inquiries where lead_id=$1 limit 1", [id!])).length
    )
      throw new AppError("This lead has inquiry history. Move it to Lost Lead to retain the record.")
    await db.query("delete from " + table + " where id=$1", [id!])
  } else if (action === "convert" && record?.demo && ["properties", "testimonials"].includes(table)) {
    await update(db, table, record.id, { demo: false, updated_at: now() })
    demo = false
  } else if (table === "properties") {
    const listing = await propertyMutation(db, change, record)
    resultId = listing.id
    demo = listing.demo
  } else if (action === "stage" && record && table === "leads") {
    await update(db, table, record.id, { stage: stageSchema.parse(data), updated_at: now() })
  } else if (action === "toggle" && record && table === "tasks") {
    await update(db, table, record.id, { completed: !(record as Task).completed, updated_at: now() })
  } else if (action === "review" && record && table === "seller_submissions") {
    await update(db, table, record.id, { status: reviewSchema.parse(data) })
  } else if (action === "save") {
    const fields = await fieldsFor(db, change, record)
    if (record) await update(db, table, record.id, { ...fields, updated_at: now() })
    else
      await insert(db, table, { ...fields, id: resultId, created_at: now(), updated_at: now(), demo: false })
  } else throw new AppError("Unsupported action.")
  const message = messages[action] || (record ? "Changes saved" : "Record created")
  const subject = table.replaceAll("_", " ")
  const name =
    (data as Partial<Client> | undefined)?.name || (data as Partial<Listing> | undefined)?.title || ""
  await activity(db, message + " · " + subject + (name ? " · " + name : ""), demo)
  return { message, id: resultId }
}
