"use client"
import { useReady } from "../ui/use-ready"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import {
  Bell,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  Columns3,
  ExternalLink,
  FileText,
  Globe,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessagesSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Star,
  Users,
  Wallet,
  X,
} from "lucide-react"
import { adminSections, type Section, type AdminData } from "@/lib/domain"
import { cn, clockTime, initials, manilaDay, prettyDate } from "@/lib/utils"
import { AdminProvider, useAdmin } from "./context"
import { Mark, Brand } from "../brand"
import { Button } from "../ui/button"
import { Modal } from "../ui/modal"
export const destinations = {
  dashboard: LayoutDashboard,
  properties: Building2,
  leads: MessagesSquare,
  clients: Users,
  appointments: CalendarDays,
  pipeline: Columns3,
  commissions: Wallet,
  tasks: ListChecks,
  brochures: FileText,
  analytics: ChartNoAxesCombined,
  testimonials: Star,
  content: Globe,
  settings: Settings,
}
export const adminHref = (key: Section) => (key === "dashboard" ? "/admin" : "/admin/" + key)

function Shell({ section, email, children }: { section: Section; email: string; children: React.ReactNode }) {
  const ready = useReady()
  const { data, notify, busy } = useAdmin()
  const { content: c, demo } = data.site
  const [collapsed, toggle] = useState(false)
  const [mobile, open] = useState(false)
  const [alerts, show] = useState(false)
  const today = manilaDay()
  const overdue = data.reminders.filter((t) => t.area === "tasks" && t.day < today)
  async function signOut() {
    try {
      const res = await fetch("/api/auth", { method: "DELETE" })
      if (!res.ok) throw Error()
      window.location.replace("/admin/login")
    } catch {
      notify("Could not sign out. Please try again.", true)
    }
  }
  const links = Object.entries(adminSections).map(([key, label]) => {
    const id = key as Section,
      Icon = destinations[id]
    return (
      <Link
        key={id}
        href={adminHref(id)}
        prefetch={false}
        title={label}
        aria-label={collapsed ? label : undefined}
        aria-current={section === id ? "page" : undefined}
        onClick={() => open(false)}
      >
        <Icon size={19} strokeWidth={1.7} />
        <span>{label}</span>
        {id === "tasks" && overdue.length > 0 && (
          <b>
            {overdue.length}
            <span className="sr-only"> overdue</span>
          </b>
        )}
      </Link>
    )
  })
  return (
    <div inert={!ready} aria-busy={!ready} className={cn("workspace", collapsed && "collapsed")}>
      <a href="#workspace" className="skip">
        Skip to workspace
      </a>
      <aside className="sidebar">
        <div className="side-brand">
          {collapsed ? (
            <Link aria-label="Public website" href="/">
              <Mark />
            </Link>
          ) : (
            <Brand content={c} />
          )}
        </div>
        <nav aria-label="Broker workspace">{links}</nav>
        <div className="sidebar-bottom">
          <button onClick={signOut} title="Sign out" aria-label="Sign out">
            <LogOut size={18} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
      <div className="work-area">
        <header className="work-header">
          <button
            type="button"
            className="round desktop-side"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => toggle(!collapsed)}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
          <button
            type="button"
            className="round mobile-side"
            aria-label="Open workspace menu"
            onClick={() => open(true)}
          >
            <Menu />
          </button>
          <div className="work-path">
            <span>Workspace</span>
            <ChevronRight size={15} />
            {adminSections[section]}
          </div>
          {demo && <span className="sample-label">Demo mode</span>}
          <div className="work-header-actions">
            <Link
              title="View website"
              href="/"
              target="_blank"
              className="plain-action"
              aria-label="View website"
            >
              <ExternalLink size={16} />
              <span>View website</span>
            </Link>
            <button
              className="round alerts"
              aria-label={"Notifications, " + data.reminders.length + " reminders"}
              onClick={() => show(true)}
            >
              <Bell size={19} />
              {data.reminders.length > 0 && <i />}
            </button>
            <span className="avatar" title={email}>
              {initials(c.broker || email)}
            </span>
          </div>
          {busy && <span className="busy-indicator" />}
        </header>
        <main id="workspace" className="work-content">
          {children}
        </main>
      </div>
      <Modal open={mobile} onClose={() => open(false)} title="Broker workspace" className="side-modal">
        <nav aria-label="Broker mobile menu">{links}</nav>
        <button className="inline-icon" onClick={signOut}>
          <LogOut size={17} /> Sign out
        </button>
      </Modal>
      <Modal open={alerts} onClose={() => show(false)} title="Today and overdue">
        {!data.reminders.length && <p className="muted">You’re up to date. No reminders due.</p>}
        {data.reminders.map((t) => (
          <Link
            href={"/admin/" + t.area + "?open=" + t.id}
            onClick={() => show(false)}
            key={t.id}
            className="alert-row"
          >
            <span>
              {t.label} <Sample demo={t.demo} />
              <small className="block muted">{t.kind}</small>
            </span>
            <b className={t.day === today ? "due-today" : ""}>
              {t.day === today ? (t.slot ? clockTime(t.slot) : "Today") : prettyDate(t.day)}
            </b>
          </Link>
        ))}
        <Button className="mt-5" asChild>
          <Link onClick={() => show(false)} href="/admin/tasks">
            View tasks
          </Link>
        </Button>
      </Modal>
    </div>
  )
}
export function Workspace({
  data,
  ...props
}: {
  data: AdminData
  section: Section
  email: string
  children: React.ReactNode
}) {
  return (
    <AdminProvider data={data}>
      <Shell {...props} />
    </AdminProvider>
  )
}
export function SectionHeader({
  title,
  note,
  children,
}: {
  title: string
  note?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <div className="admin-heading">
      <div>
        <h1>{title}</h1>
        {note && <div className="muted">{note}</div>}
      </div>
      <div className="actions">{children}</div>
    </div>
  )
}
export function Sample({ demo }: { demo?: boolean }) {
  return demo ? <span className="sample-label">Sample</span> : null
}
export function Badge({ value }: { value: string }) {
  const tone = [
    "Approved",
    "Paid",
    "Available",
    "Closed Deal",
    "Published",
    "Active",
    "Completed",
    "Accepted",
  ].includes(value)
    ? "green"
    : ["Pending", "Requested", "Reserved", "Negotiation", "High", "Reviewing", "Under Negotiation"].includes(
          value,
        )
      ? "gold"
      : ["Overdue", "Cancelled", "Declined", "Lost Lead"].includes(value)
        ? "red"
        : "neutral"
  return <span className={"status-tag " + tone}>{value}</span>
}
export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn("admin-panel", className)}>
      {title && (
        <div className="admin-panel-title">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
export function DataMode({ section }: { section: Section }) {
  const { data } = useAdmin()
  const router = useRouter()
  if (!data.site.demo) return null
  const { report, newLeads: count } = data.insights!
  return (
    <div className="data-mode">
      <div>
        <strong>{report.sample ? "Sample data" : "Business data"}</strong>
        <span>
          {report.sample ? "Fictional records and simulated activity only." : "Sample records are excluded."}
        </span>
        {!!count && <Link href="/admin/leads?filter=real">{count} new submissions</Link>}
      </div>
      <div className="segments">
        {["sample", "live"].map((scope) => (
          <button
            aria-pressed={(scope === "sample") === report.sample}
            key={scope}
            onClick={() => {
              const p = new URLSearchParams(location.search)
              p.set("scope", scope)
              router.push(adminHref(section) + "?" + p.toString())
            }}
          >
            {scope === "sample" ? "Sample" : "Business"}
          </button>
        ))}
      </div>
    </div>
  )
}
export function CloseButton({ close }: { close: () => void }) {
  return (
    <button type="button" className="round" aria-label="Close" onClick={close}>
      <X size={16} />
    </button>
  )
}
