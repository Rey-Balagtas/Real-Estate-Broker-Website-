import { notFound, redirect } from "next/navigation"
import { adminSections, type Section } from "@/lib/domain"
import { session } from "@/lib/server/auth"
import { isLocal } from "@/lib/server/env"
import { adminData, type AdminQuery } from "@/lib/server/admin"
import { website } from "@/lib/server/public"
import { Workspace } from "@/components/admin/workspace"
import { Login } from "@/components/admin/login"
import { Overview, Analytics } from "@/components/admin/overview"
import { Appointments, Tasks } from "@/components/admin/schedule"
import { ListingManager, Brochures } from "@/components/admin/listings"
import { Clients, Leads } from "@/components/admin/crm"
import { Commissions } from "@/components/admin/commissions"
import { SettingsManager, Testimonials } from "@/components/admin/settings"
import "../../(public)/public.css"
import "../admin.css"
export const dynamic = "force-dynamic"
export const metadata = { title: "Broker workspace", robots: { index: false, follow: false } }
type Props = { params: Promise<{ section?: string[] }>; searchParams: Promise<AdminQuery> }
export default async function AdminPage({ params, searchParams }: Props) {
  const { section: parts = [] } = await params
  const [path = "dashboard"] = parts
  const user = await session()
  if (!user) {
    if (path !== "login") redirect("/admin/login")
    return (
      <Login
        content={(await website()).content}
        local={isLocal()}
        generated={!process.env.DEMO_ADMIN_PASSWORD}
      />
    )
  }
  if (path === "login") redirect("/admin")
  if (parts.length > 1 || !Object.hasOwn(adminSections, path)) notFound()
  const section = path as Section
  const query = await searchParams
  const data = await adminData(section, query)
  const openId = typeof query.open === "string" ? query.open : undefined
  const pages: Record<Section, React.ReactNode> = {
    dashboard: <Overview />,
    analytics: <Analytics />,
    properties: <ListingManager openId={openId} />,
    appointments: <Appointments openId={openId} />,
    tasks: <Tasks openId={openId} />,
    leads: <Leads openId={openId} filter={query.filter} />,
    clients: <Clients openId={openId} />,
    pipeline: <Leads pipeline openId={openId} />,
    brochures: <Brochures openId={openId} />,
    commissions: <Commissions openId={openId} />,
    testimonials: <Testimonials />,
    content: <SettingsManager key={"content-" + openId} content policies={openId === "policies"} />,
    settings: <SettingsManager key={"settings-" + data.site.demo} />,
  }
  return (
    <Workspace key={section + "-" + openId} section={section} data={data} email={user.email}>
      {pages[section]}
    </Workspace>
  )
}
