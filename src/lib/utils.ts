import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import type { Commission, Property, WorkingHours } from "./domain"
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
export const inquiryReference = (id: string) => id.replaceAll("-", "").slice(0, 12).toUpperCase()
export const money = (n: number, cents = false) =>
  "₱" +
  (Number.isFinite(n) ? n : 0).toLocaleString("en-PH", {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  })
export function compact(n: number) {
  if (Math.abs(n) >= 1e9) return "₱" + +(n / 1e9).toFixed(2) + "B"
  if (Math.abs(n) >= 1e6) return "₱" + +(n / 1e6).toFixed(2) + "M"
  if (Math.abs(n) >= 1e3) return "₱" + +(n / 1e3).toFixed(1) + "K"
  return money(n)
}
export const place = (p: Pick<Property, "city" | "province">) =>
  [p.city, p.province].filter(Boolean).join(", ")
export const size = (p: Pick<Property, "floor_area" | "lot_area">) => Math.max(p.floor_area, p.lot_area)
export function address(p: Property) {
  return [p.address, p.barangay, p.city, p.province].filter(Boolean).join(", ")
}
export const labelOf = (p: Pick<Property, "title" | "reference">) => p.title + " (" + p.reference + ")"
export const isEmpty = (value?: string) => !value?.trim() || /^\[[A-Z_]+\]$/.test(value)
export function slugify(title: string) {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
}
const offset = 8 * 3600000
export const manilaDay = (when: Date | string = new Date()) =>
  new Date(new Date(when).valueOf() + offset).toISOString().slice(0, 10)
export const addDays = (day: string, n: number) =>
  new Date(Date.parse(day + "T00:00Z") + n * 86400000).toISOString().slice(0, 10)
export const dayOfWeek = (day: string) => new Date(day + "T12:00Z").getUTCDay()
export function prettyDate(
  day: string,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" },
) {
  if (!day) return "—"
  return new Date(day.length === 10 ? day + "T00:00:00+08:00" : day).toLocaleDateString("en-PH", {
    ...options,
    timeZone: "Asia/Manila",
  })
}
export const slotOf = (hour: number) => String(hour).padStart(2, "0") + ":00"
export const clockTime = (slot: string) => {
  const hour = Number(slot.slice(0, 2))
  return (hour % 12 || 12) + slot.slice(2) + (hour >= 12 && hour < 24 ? " PM" : " AM")
}
export function slotsFor(
  day: string,
  hours: WorkingHours,
  taken: { day: string; slot: string }[],
  now = new Date(),
) {
  if (
    !day ||
    day < manilaDay(now) ||
    day > addDays(manilaDay(now), 90) ||
    hours.blocked.includes(day) ||
    !hours.days.includes(dayOfWeek(day))
  )
    return []
  const all = Array.from({ length: Math.max(0, hours.end - hours.start) }, (_, i) => slotOf(hours.start + i))
  return all.filter(
    (slot) =>
      Date.parse(day + "T" + slot + ":00+08:00") > now.getTime() &&
      !taken.some((a) => a.day === day && a.slot === slot),
  )
}
export function commissionFor(item: Pick<Commission, "price" | "rate" | "split" | "expenses">) {
  const gross = Math.round(item.price * item.rate) / 100
  const shared = Math.round(gross * item.split) / 100
  return { gross, shared, net: Math.round((gross - shared - item.expenses) * 100) / 100 }
}
export function amortize(price: number, down: number, annual: number, years: number) {
  const payment = Math.round(price * down) / 100
  const principal = Math.max(0, Math.round((price - payment) * 100) / 100)
  const months = Math.max(1, Math.min(600, Math.round(years * 12)))
  const r = annual / 1200
  const monthly = r === 0 ? principal / months : (principal * r) / -Math.expm1(-months * Math.log1p(r))
  let balance = principal
  const rows = Array.from({ length: months }, (_, index) => {
    const interest = balance * r
    const principalPaid = index === months - 1 ? balance : Math.min(balance, monthly - interest)
    balance = Math.max(0, balance - principalPaid)
    return {
      month: index + 1,
      principal: principalPaid,
      interest,
      payment: principalPaid + interest,
      balance,
    }
  })
  const total = rows.reduce((sum, item) => sum + item.payment, 0)
  return { payment, principal, monthly, interest: Math.max(0, total - principal), total, rows }
}
export function listText(value: string) {
  return [
    ...new Set(
      value
        .split(/[,\n]/)
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ]
}
export function initials(value: string) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase()
}
export const asset = (n: number) => "/images/" + n + ".webp"
