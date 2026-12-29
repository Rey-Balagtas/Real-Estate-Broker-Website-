import type { Commission, Report, Property, Lead, Inquiry, Appointment } from "./domain"
import { commissionFor, manilaDay, prettyDate } from "./utils"
export type Point = { name: string; value: number }
export function groupBy(rows: string[]): Point[] {
  const counts = new Map<string, number>()
  for (const label of rows) if (label) counts.set(label, (counts.get(label) || 0) + 1)
  return Array.from(counts, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
}
export type MetricsInput = {
  report: Report
  properties: Pick<Property, "id" | "title">[]
  inquiries: Pick<Inquiry, "created_at">[]
  appointments: Pick<Appointment, "created_at">[]
  leads: Pick<Lead, "source">[]
  commissions: Pick<Commission, "price" | "rate" | "split" | "expenses" | "sold_on">[]
}
export function businessMetrics(data: MetricsInput) {
  const { from, to } = data.report
  const { inquiries, appointments, commissions, leads } = data
  const months = new Set<string>()
  let cursor = from.slice(0, 7)
  const annual = Number(to.slice(0, 4)) - Number(from.slice(0, 4)) >= 2
  if (annual) {
    for (const row of [
      ...inquiries.map((q) => manilaDay(q.created_at)),
      ...commissions.map((c) => c.sold_on),
    ])
      months.add(row.slice(0, 4))
  } else {
    while (cursor <= to.slice(0, 7) && months.size < 25) {
      months.add(cursor)
      const date = new Date(cursor + "-01T00:00Z")
      date.setUTCMonth(date.getUTCMonth() + 1)
      cursor = date.toISOString().slice(0, 7)
    }
  }
  const periods = Array.from(months)
    .sort()
    .map((key) => {
      const sales = commissions.filter((c) => c.sold_on.startsWith(key))
      return {
        period: key,
        name: annual ? key : prettyDate(key + "-01", { month: "short", year: "2-digit" }),
        inquiries: inquiries.filter((q) => manilaDay(q.created_at).startsWith(key)).length,
        sales: sales.reduce((sum, c) => sum + c.price, 0),
        revenue: sales.reduce((sum, c) => sum + commissionFor(c).net, 0),
      }
    })
  const tally = (key: "category" | "location") => {
    const map = new Map<string, number>()
    for (const row of data.report.top)
      if (row[key] && row.views) map.set(row[key], (map.get(row[key]) || 0) + row.views)
    return Array.from(map, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  }
  const performance = data.report.top.map((item) => ({
    ...item,
    name: data.properties.find((p) => p.id === item.property_id)?.title || "Removed listing",
  }))
  return {
    periods,
    performance,
    locations: tally("location"),
    categories: tally("category"),
    sources: groupBy(leads.map((l) => l.source)),
    inquiries: inquiries.length,
    appointments: appointments.length,
    sales: commissions.reduce((s, c) => s + c.price, 0),
    earnings: commissions.reduce((s, c) => s + commissionFor(c).net, 0),
  }
}
export function commissionTotals(
  records: Pick<Commission, "price" | "rate" | "split" | "expenses" | "status">[],
) {
  return records.reduce(
    (s, c) => {
      const { net, gross, shared } = commissionFor(c)
      s.sales += c.price
      s.gross += gross
      s.shared += shared
      s.expenses += c.expenses
      s.net += net
      if (c.status === "Paid") s.earned += net
      else s.pending += net
      return s
    },
    { sales: 0, gross: 0, shared: 0, expenses: 0, net: 0, earned: 0, pending: 0 },
  )
}
