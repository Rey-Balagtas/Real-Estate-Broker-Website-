import { type Site } from "../domain"
import { clearExamples, newSite } from "../settings"
import { type Database, now, update, activity } from "./sql"

export async function getSite(db: Database, lock = false) {
  const fallback = newSite(false)
  if (lock) {
    await db.query(
      "insert into website_settings (id,content,hours,demo,updated_at) values ('site',$1,$2,false,$3) on conflict(id) do nothing",
      [JSON.stringify(fallback.content), JSON.stringify(fallback.hours), fallback.updated_at],
    )
    // A no-op UPDATE locks the single schedule row for the current transaction.
    await db.query("update website_settings set updated_at=updated_at where id='site'")
  }
  const [site] = await db.query<Site>(
    "select content,hours,demo,updated_at from website_settings where id='site'",
  )
  return site
    ? { ...site, content: { ...fallback.content, ...site.content } }
    : { ...fallback, updated_at: "" }
}
const sampleTables = [
  "analytics",
  "activity",
  "tasks",
  "commissions",
  "appointments",
  "seller_submissions",
  "inquiries",
  "leads",
  "clients",
  "testimonials",
  "properties",
] as const
export async function sampleCount(db: Database) {
  const [row] = await db.query<{ total: string | number }>(
    "select " +
      sampleTables.map((t) => "(select count(*) from " + t + " where demo)").join("+") +
      " as total",
  )
  return Number(row.total)
}
export async function clearSamples(db: Database) {
  const site = await getSite(db, true)
  const count = await sampleCount(db)
  for (const table of sampleTables) await db.query("delete from " + table + " where demo")
  if (site.demo)
    await update(db, "website_settings", "site", {
      demo: false,
      content: clearExamples(site.content),
      updated_at: now(),
    })
  await activity(db, "Removed " + count + " sample records")
  return count
}
