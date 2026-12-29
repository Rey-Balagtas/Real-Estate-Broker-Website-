import type { Listing, Property, Testimonial } from "../domain"
import { AppError, insert, update, type Database } from "./sql"

const publicFields =
  "p.id,p.reference,p.slug,p.title,p.description,p.type,p.purpose,p.completion,p.status,p.price,p.province,p.city,p.barangay,p.address,p.latitude,p.longitude,p.bedrooms,p.bathrooms,p.floor_area,p.lot_area,p.parking,p.furnishing,p.amenities,p.nearby,p.video,p.tour,p.featured,p.published,p.demo,p.created_at,p.updated_at"
export const published = "p.published and p.status not in ('Draft','Archived')"
type SelectBy = { id?: string; slug?: string }
type Photo = { property_id: string; url: string; kind: "plan" | "photo" }
async function listings(db: Database, admin: boolean, by?: SelectBy) {
  const where = (admin ? "true" : published) + (by?.id ? " and p.id=$1" : by?.slug ? " and p.slug=$1" : "")
  const args = by?.id ? [by.id] : by?.slug ? [by.slug] : []
  const [rows, images] = await Promise.all([
    db.query<Listing>(
      "select " +
        publicFields +
        (admin ? ",v.owner_name,v.owner_contact,v.agreement,v.notes" : "") +
        " from properties p " +
        (admin ? "left join property_private v on v.property_id=p.id " : "") +
        "where " +
        where +
        " order by p.featured desc, p.created_at desc",
      args,
    ),
    db.query<Photo>(
      "select i.property_id,i.url,i.kind from property_images i join properties p on p.id=i.property_id where " +
        where +
        " order by i.position",
      args,
    ),
  ])
  const lookup = new Map(
    rows.map((row) => {
      row.images = []
      row.plans = []
      return [row.id, row]
    }),
  )
  for (const img of images)
    lookup.get(img.property_id)?.[img.kind === "photo" ? "images" : "plans"].push(img.url)
  return rows
}
export const publicProperties = (db: Database, by?: SelectBy): Promise<Property[]> => listings(db, false, by)
export const adminProperties = (db: Database, by?: SelectBy) => listings(db, true, by)
export const publicReviews = (db: Database) =>
  db.query<Testimonial>(
    "select id,name,detail,quote,rating,photo,published,demo,created_at,updated_at from testimonials where published order by created_at desc",
  )
export async function saveListing(db: Database, listing: Listing, editing = false) {
  const { owner_name, owner_contact, notes, agreement, images, plans, ...row } = listing
  const owner = { owner_name, owner_contact, notes, agreement }
  if (editing) {
    await update(db, "properties", row.id, row)
    await update(db, "property_private", row.id, owner, "property_id")
    await db.query("delete from property_images where property_id=$1", [row.id])
  } else {
    await insert(db, "properties", row)
    await insert(db, "property_private", { property_id: row.id, ...owner })
  }
  for (const [kind, media] of [
    ["photo", images],
    ["plan", plans],
  ] as const) {
    for (const [position, url] of media.entries()) {
      await insert(db, "property_images", {
        property_id: row.id,
        id: crypto.randomUUID(),
        kind,
        position,
        url,
      })
    }
  }
}
export async function findPublic(db: Database, id: string) {
  const [p] = await publicProperties(db, { id })
  if (!p) throw new AppError("This listing is no longer published.", 404)
  return p
}
