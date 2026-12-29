import "server-only"
import { loadInsights, reminders } from "./insights"
import { type Section, type AdminData } from "../domain"
import { read } from "./database"
import { requireAdmin } from "./auth"
import { adminProperties } from "./properties"
import { getSite, sampleCount } from "./site"
import { isLocal, emailEnabled } from "./env"
export type AdminQuery = { from?: string; to?: string; scope?: string; open?: string; filter?: string }
export async function adminData(section: Section, query: AdminQuery): Promise<AdminData> {
  await requireAdmin()
  return read(async (db) => {
    const site = await getSite(db)
    const needReports = ["analytics", "dashboard"].includes(section)
    const sample = site.demo && query.scope !== "live"
    const should = (...areas: Section[]) => areas.includes(section)
    const list = <T>(table: string, needed: boolean, sort = "created_at desc"): Promise<T[]> =>
      needed ? db.query<T>("select * from " + table + " order by " + sort) : Promise.resolve([])
    const [
      properties,
      clients,
      leads,
      inquiries,
      sellers,
      appointments,
      commissions,
      tasks,
      testimonials,
      alerts,
      insights,
      count,
    ] = await Promise.all([
      should(
        "properties",
        "leads",
        "clients",
        "appointments",
        "pipeline",
        "commissions",
        "tasks",
        "brochures",
        "content",
        "settings",
      )
        ? adminProperties(db)
        : [],
      list<AdminData["clients"][number]>(
        "clients",
        should("clients", "leads", "pipeline", "commissions", "appointments", "tasks"),
      ),
      list<AdminData["leads"][number]>("leads", should("clients", "leads", "pipeline", "tasks")),
      list<AdminData["inquiries"][number]>("inquiries", should("clients", "leads", "pipeline")),
      list<AdminData["sellers"][number]>("seller_submissions", should("leads", "pipeline", "clients")),
      list<AdminData["appointments"][number]>(
        "appointments",
        should("clients", "leads", "appointments", "pipeline"),
        "day asc, slot asc",
      ),
      list<AdminData["commissions"][number]>("commissions", should("commissions")),
      list<AdminData["tasks"][number]>("tasks", section === "tasks", "due asc"),
      list<AdminData["testimonials"][number]>("testimonials", section === "testimonials"),
      reminders(db),
      needReports ? loadInsights(db, query, sample, section === "dashboard") : null,
      section === "settings" ? sampleCount(db) : Promise.resolve(0),
    ])
    return {
      site,
      properties,
      clients,
      leads,
      inquiries,
      sellers,
      appointments,
      commissions,
      tasks,
      testimonials,
      reminders: alerts,
      insights,
      sampleCount: count,
      local: isLocal(),
      emailConfigured: emailEnabled(),
    }
  })
}
