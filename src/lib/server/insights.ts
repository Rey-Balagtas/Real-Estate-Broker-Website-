import { z } from "zod"
import { type Appointment, type Commission, type Activity, type Report } from "../domain"
import { addDays, manilaDay } from "../utils"
import { businessMetrics, commissionTotals, type MetricsInput } from "../reports"
import { type Database } from "./sql"

type Range = { from?: string; to?: string }
function date(value: string | undefined, fallback: string) {
  return z.iso.date().safeParse(value).success ? value! : fallback
}

// Only report inputs cross the database boundary. Names, contact information,
// private notes, photos and owner fields have no role in aggregate metrics.
export async function loadInsights(db: Database, range: Range, sample: boolean, overview: boolean) {
  const today = manilaDay()
  const to = date(range.to, today)
  const from = date(range.from, addDays(to, -179))
  const span = { from: from > to ? to : from, to, sample }
  const args = [
    sample,
    new Date(span.from + "T00:00:00+08:00").toISOString(),
    new Date(span.to + "T23:59:59.999+08:00").toISOString(),
  ]
  const period = " where demo=$1 and created_at>=$2 and created_at<=$3"
  const filter = " from analytics" + period
  const [[totals], top, properties, inquiries, appointments, leads, commissions, [newLeads], dashboard] =
    await Promise.all([
      db.query<{ visitors: number; views: number; converted: number; pages: number }>(
        `
  select count(distinct case when event in ('visit','property') then visitor end) as visitors,
  count(case when event='property' then 1 end) as views,
  count(case when event in ('visit','property') then 1 end) as pages,
  count(distinct case when event in ('inquiry','booking') and visitor in
    (select visitor from analytics where demo=$1 and created_at>=$2 and created_at<=$3 and event in ('visit','property')) then visitor end) as converted` +
          filter,
        args,
      ),
      db.query<Report["top"][number]>(
        `
  select property_id, location, category,
  count(case when event='property' then 1 end) as views,
  count(case when event in ('inquiry','booking') then 1 end) as inquiries` +
          filter +
          `
  and property_id is not null group by property_id,location,category order by views desc`,
        args,
      ),
      db.query<MetricsInput["properties"][number]>("select id,title from properties"),
      db.query<MetricsInput["inquiries"][number]>("select created_at from inquiries" + period, args),
      db.query<MetricsInput["appointments"][number]>("select created_at from appointments" + period, args),
      db.query<MetricsInput["leads"][number]>("select source from leads" + period, args),
      db.query<MetricsInput["commissions"][number]>(
        "select price,rate,split,expenses,sold_on from commissions where demo=$1 and sold_on>=$2 and sold_on<=$3",
        [sample, span.from, span.to],
      ),
      db.query<{ count: number }>("select count(*) as count from leads where not demo and stage='New Lead'"),
      overview ? dashboardNumbers(db, sample, today) : null,
    ])
  const report: Report = {
    ...span,
    visitors: Number(totals.visitors),
    pages: Number(totals.pages),
    views: Number(totals.views),
    converted: Number(totals.converted),
    top: top.map((row) => ({ ...row, views: Number(row.views), inquiries: Number(row.inquiries) })),
  }
  const summary = businessMetrics({ report, properties, inquiries, appointments, leads, commissions })
  return { report, summary, newLeads: Number(newLeads.count), dashboard }
}

async function dashboardNumbers(db: Database, sample: boolean, today: string) {
  const time = new Date().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Manila",
  })
  const [[counts], sales, schedule, activity] = await Promise.all([
    db.query<Record<string, string | number>>(
      `select
 (select count(*) from properties where demo=$1) as total,
 (select count(*) from properties where demo=$1 and status='Available') as available,
 (select count(*) from properties where demo=$1 and status='Reserved') as reserved,
 (select count(*) from properties where demo=$1 and status='Sold') as sold,
 (select count(*) from leads where demo=$1 and stage='New Lead') as fresh,
 (select count(*) from clients where demo=$1 and status='Active') as active,
 (select count(*) from appointments where demo=$1 and status in ('Requested','Approved') and (day>$2 or (day=$2 and slot>$3))) as upcoming,
 ((select count(*) from leads where demo=$1 and follow_up<>'' and follow_up<=$2 and stage not in ('Closed Deal','Lost Lead'))+
 (select count(*) from clients where demo=$1 and follow_up<>'' and follow_up<=$2 and status<>'Inactive')+
 (select count(*) from tasks where demo=$1 and not completed and kind='Follow-up')) as pending`,
      [sample, today, time],
    ),
    db.query<Pick<Commission, "price" | "rate" | "split" | "expenses" | "sold_on" | "status">>(
      "select price,rate,split,expenses,sold_on,status from commissions where demo=$1",
      [sample],
    ),
    db.query<Pick<Appointment, "id" | "slot" | "name" | "kind" | "status">>(
      "select id,slot,name,kind,status from appointments where demo=$1 and day=$2 and status<>'Cancelled' order by slot",
      [sample, today],
    ),
    db.query<Activity>("select * from activity where demo=$1 order by created_at desc limit 5", [sample]),
  ])
  return {
    today,
    counts: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Number(v)])),
    schedule,
    activity,
    totals: commissionTotals(sales),
    volume: commissionTotals(sales.filter((c) => c.sold_on.startsWith(today.slice(0, 7)))).sales,
  }
}
export type Insights = Awaited<ReturnType<typeof loadInsights>>

export type Reminder = {
  id: string
  area: "clients" | "leads" | "tasks" | "appointments" | "commissions"
  label: string
  kind: string
  day: string
  slot: string
  demo: boolean
}
export function reminders(db: Database) {
  return db.query<Reminder>(
    `
  select id,'tasks' as area,title as label,kind,due as day,'' as slot,demo from tasks where not completed and due<=$1
  union all select id,'leads',name,'Lead follow-up',follow_up,'',demo from leads where follow_up<>'' and follow_up<=$1 and stage not in ('Closed Deal','Lost Lead')
  union all select id,'clients',name,'Client follow-up',follow_up,'',demo from clients where follow_up<>'' and follow_up<=$1 and status<>'Inactive'
  union all select id,'commissions',property_label,'Payment due',payment_due,'',demo from commissions where payment_due<=$1 and status='Pending'
  union all select id,'appointments',name,kind,day,slot,demo from appointments where day=$1 and status in ('Requested','Approved')
  order by demo,day,slot`,
    [manilaDay()],
  )
}
