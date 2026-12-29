"use client"
import { useRouter } from "next/navigation"
import Link from "next/link"
import {
  ArrowRight,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  Clock3,
  Download,
  MessagesSquare,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react"
import { type AdminData } from "@/lib/domain"
import type { businessMetrics } from "@/lib/reports"
import { clockTime, compact, money, prettyDate } from "@/lib/utils"
import { csvDownload } from "@/lib/browser"
import { Button } from "../ui/button"
import { useAdmin } from "./context"
import { DataMode, Panel, SectionHeader } from "./workspace"
import { Ranks, Trend } from "./charts"

type Metric = [label: string, value: string | number, icon?: LucideIcon, detail?: string]
function Metrics({ items }: { items: Metric[] }) {
  return (
    <div className="metrics">
      {items.map(([label, value, Icon, detail]) => (
        <div key={label} className="metric">
          <span>
            {label}
            {Icon && <Icon size={18} />}
          </span>
          <strong title={detail}>{value}</strong>
          {detail && <small>{detail}</small>}
        </div>
      ))}
    </div>
  )
}
type Summary = ReturnType<typeof businessMetrics>
function Performance({ summary: s }: { summary: Summary }) {
  const trend = (key: "sales" | "inquiries" | "revenue") =>
    s.periods.map((p) => ({ name: p.name, value: p[key] }))
  return (
    <div className="dashboard-charts">
      <Panel title="Monthly inquiries">
        <Trend points={trend("inquiries")} label="Inquiries" />
      </Panel>
      <Panel title="Sales performance">
        <Trend points={trend("sales")} label="Sales" currency bars />
      </Panel>
      <Panel title="Commission revenue">
        <Trend points={trend("revenue")} label="Net commission" currency />
      </Panel>
      <Panel title="Lead sources">
        <Ranks points={s.sources} />
      </Panel>
      <Panel title="Most viewed properties">
        <Ranks points={s.performance.filter((p) => p.views).map((p) => ({ name: p.name, value: p.views }))} />
      </Panel>
      <Panel title="Most inquired properties">
        <Ranks
          points={s.performance
            .filter((p) => p.inquiries)
            .sort((a, b) => b.inquiries - a.inquiries)
            .map((p) => ({ name: p.name, value: p.inquiries }))}
        />
      </Panel>
    </div>
  )
}
export function Overview() {
  const { data } = useAdmin()
  const { summary, report, dashboard } = data.insights!
  const { today, counts, totals, volume, schedule, activity } = dashboard!
  return (
    <>
      <SectionHeader
        title="Dashboard"
        note={
          prettyDate(today, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) +
          " · Asia/Manila"
        }
      >
        <Button asChild variant="outline">
          <Link href="/admin/appointments">
            <CalendarDays /> Calendar
          </Link>
        </Button>
        <Button asChild>
          <Link href="/admin/properties?open=new">
            <Building2 /> Add property
          </Link>
        </Button>
      </SectionHeader>
      <DataMode section="dashboard" />
      <Metrics
        items={[
          ["New inquiries", counts.fresh, MessagesSquare],
          ["Active clients", counts.active, Users],
          ["Upcoming appointments", counts.upcoming, CalendarDays],
          ["Pending follow-ups", counts.pending, Clock3],
        ]}
      />
      <div className="dashboard-grid">
        <Panel
          title="Property portfolio"
          action={
            <Link href="/admin/properties" className="text-link">
              Manage <ArrowRight />
            </Link>
          }
        >
          <div className="portfolio">
            {(
              [
                ["Total", counts.total],
                ["Available", counts.available],
                ["Reserved", counts.reserved],
                ["Sold", counts.sold],
              ] as [string, number][]
            ).map(([label, n]) => (
              <div key={label}>
                <strong>{n}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel
          title="Sales and earnings"
          action={
            <Link href="/admin/commissions" className="text-link">
              <Wallet size={16} /> Finances
            </Link>
          }
        >
          <div className="portfolio finance-snapshot">
            {(
              [
                ["Monthly sales", volume],
                ["Commission earned", totals.earned],
                ["Pending commission", totals.pending],
              ] as [string, number][]
            ).map(([label, value]) => (
              <div key={label}>
                <strong title={money(value, true)}>{compact(value)}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel
          title="Today’s schedule"
          action={
            <Link href="/admin/appointments" className="text-link">
              All appointments
            </Link>
          }
        >
          {schedule.length ? (
            schedule.map((a) => (
              <Link href={"/admin/appointments?open=" + a.id} key={a.id} className="dashboard-row">
                <time>{clockTime(a.slot)}</time>
                <div>
                  {a.name}
                  <small>
                    {a.kind} · {a.status}
                  </small>
                </div>
              </Link>
            ))
          ) : (
            <p className="table-empty">No appointments today.</p>
          )}
        </Panel>
        <Panel title="Recent activity">
          {activity.slice(0, 5).map((a) => (
            <div className="dashboard-row" key={a.id}>
              <i />
              <span>{a.label}</span>
              <small>{prettyDate(a.created_at, { month: "short", day: "numeric" })}</small>
            </div>
          ))}
          {!activity.length && <p className="table-empty">New business activity will appear here.</p>}
        </Panel>
      </div>
      <div className="sub-heading">
        <h2>Performance</h2>
        <Link className="text-link" href={"/admin/analytics?scope=" + (report.sample ? "sample" : "live")}>
          Analytics <ArrowRight />
        </Link>
      </div>
      <Performance summary={summary} />
    </>
  )
}
function exportReport(data: AdminData, s: Summary) {
  const r = data.insights!.report
  const rows: Record<string, unknown>[] = []
  function point(metric: string, label: string, value: number) {
    rows.push({
      Dataset: r.sample ? "Sample" : "Business",
      From: r.from,
      To: r.to,
      Metric: metric,
      Label: label,
      Value: value,
    })
  }
  point("Visitors", "Unique sessions", r.visitors)
  point("Page views", "All", r.pages)
  point("Property views", "All", r.views)
  point("Converted sessions", "All", r.converted)
  point("Conversion rate (%)", "All", r.visitors ? Math.round((r.converted / r.visitors) * 10000) / 100 : 0)
  point("Appointment requests", "All", s.appointments)
  point("Inquiries", "All", s.inquiries)
  for (const p of s.periods) {
    point("Sales (PHP)", p.period, p.sales)
    point("Net commission (PHP)", p.period, p.revenue)
    point("Inquiries", p.period, p.inquiries)
  }
  for (const p of s.performance) {
    point("Property views", p.name, p.views)
    point("Property inquiries", p.name, p.inquiries)
  }
  for (const key of ["locations", "categories", "sources"] as const)
    for (const p of s[key]) point(key, p.name, p.value)
  csvDownload("analytics-" + r.from + "-" + r.to, rows)
}
export function Analytics() {
  const { data, notify } = useAdmin(),
    router = useRouter()
  const { report: r, summary } = data.insights!
  return (
    <>
      <SectionHeader title="Analytics" note="Explore traffic, client requests, and sales by date.">
        <Button variant="outline" onClick={() => exportReport(data, summary)}>
          <Download /> Export report
        </Button>
      </SectionHeader>
      <DataMode section="analytics" />
      <form
        key={r.from + r.to}
        className="report-dates"
        onSubmit={(e) => {
          e.preventDefault()
          const values = new FormData(e.currentTarget),
            from = String(values.get("from")),
            to = String(values.get("to"))
          if (from > to) {
            notify("The start date must be on or before the end date.", true)
            return
          }
          router.push(
            "/admin/analytics?" + new URLSearchParams({ from, to, scope: r.sample ? "sample" : "live" }),
          )
        }}
      >
        <label className="field">
          From
          <input type="date" name="from" defaultValue={r.from} required />
        </label>
        <label className="field">
          Through
          <input type="date" name="to" defaultValue={r.to} required />
        </label>
        <Button type="submit">Apply dates</Button>
      </form>
      <Metrics
        items={[
          ["Website visitors", r.visitors, Users, "Unique browser sessions"],
          ["Property page views", r.views, Building2, r.pages + " total page views"],
          [
            "Inquiry conversion",
            r.visitors ? ((100 * r.converted) / r.visitors).toFixed(1) + "%" : "—",
            ChartNoAxesCombined,
            summary.inquiries + " total inquiries",
          ],
          ["Appointment requests", summary.appointments, CalendarDays],
          ["Sales volume", compact(summary.sales), Wallet, money(summary.sales)],
          ["Net commissions", compact(summary.earnings), Wallet, money(summary.earnings)],
        ]}
      />
      <p className="note mb-5">
        Conversion counts tracked visitor sessions with an inquiry or booking. Form totals include submissions
        from visitors who turned off analytics.
      </p>
      <Performance summary={summary} />
      <div className="dashboard-grid mt-5">
        <Panel title="Popular locations">
          <Ranks points={summary.locations} />
        </Panel>
        <Panel title="Popular property categories">
          <Ranks points={summary.categories} />
        </Panel>
      </div>
    </>
  )
}
