import { z } from "zod"
import {
  appointmentKinds,
  appointmentStatuses,
  clientStatuses,
  completions,
  contactMethods,
  furnishings,
  priorities,
  propertyTypes,
  purposes,
  sellerStatuses,
  stages,
  statuses,
  taskKinds,
} from "./domain"
const short = z.string().trim().max(180)
const text = z.string().trim().max(5000)
const required = short.min(1, "Fill in the required fields.")
const email = z.email("Enter a valid email address.").max(254).toLowerCase()
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 \-.()]{7,30}$/, "Enter a valid contact number.")
  .refine((v) => v.replace(/\D/g, "").length >= 7, "Enter at least 7 digits.")
const number = z.number().nonnegative().max(1e12)
const price = number.positive("Price must be greater than zero.")
const percentage = z.number().min(0).max(100)
const count = z.number().int().min(0).max(1000)
const list = z.array(required).max(80)
const day = z.iso.date()
const optionalDay = z.union([day, z.literal("")])
const id = z.uuid()
const nullableId = id.nullable()
const blank = z.literal("")
const url = z.url({ protocol: /^https$/ }).max(1800)
const link = z.union([url, blank])
export const photo = z
  .string()
  .regex(/^(?:\/images\/\d+\.webp|\/api\/media\/[a-f0-9-]{36})$/, "Choose a valid uploaded photo.")
const maybePhoto = photo.or(blank)
const coordinates = { latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }
const contact = z.object({ name: required.min(2, "Please enter your name."), email, phone })
const booking = z.object({
  day,
  slot: z.string().regex(/^([01]\d|2[0-3]):00$/),
  kind: z.enum(appointmentKinds),
})
const match = z.object({
  location: short,
  budget: number,
  type: short,
  bedrooms: count,
  amenities: list,
  timeline: short,
  financing: short,
})
const seller = z.object({
  type: z.enum(propertyTypes),
  location: required,
  lot_area: number,
  floor_area: number,
  expected_price: price,
  description: text.min(5, "Please include a short description."),
  contact_method: z.enum(contactMethods),
})
export const requestSchema = contact
  .extend({
    action: z.enum(["contact", "inquiry", "booking", "match", "seller"]),
    property_id: nullableId.default(null),
    message: text.default(""),
    booking: booking.optional(),
    match: match.optional(),
    seller: seller.optional(),
    company_website: z.literal("").default(""),
    consent: z.literal(true, { error: "Please agree to the privacy notice." }),
    visitor: z.uuid().optional(),
    submission_key: z.uuid().optional(),
  })
  .superRefine((data, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: "custom", message })
    if (data.action === "booking" && !data.booking) issue("Select an appointment time.")
    if (data.action === "booking" && data.booking?.kind === "In-person viewing" && !data.property_id)
      issue("Choose a property to view.")
    if (data.action === "inquiry" && !data.property_id) issue("Select a property.")
    if (data.action === "match" && !data.match) issue("Complete the questionnaire.")
    if (data.action === "seller" && !data.seller) issue("Please include your property details.")
    if (["inquiry", "contact"].includes(data.action) && !data.message) issue("Please enter a message.")
  })
export type RequestData = z.infer<typeof requestSchema>
export const propertySchema = z
  .object({
    title: required,
    reference: required
      .max(32)
      .regex(/^[a-z0-9-]+$/i, "The reference may only contain letters, numbers and hyphens.")
      .toUpperCase(),
    description: text.min(1),
    type: z.enum(propertyTypes),
    purpose: z.enum(purposes),
    completion: z.enum(completions),
    status: z.enum(statuses),
    price,
    province: required,
    city: required,
    barangay: required,
    address: short,
    ...coordinates,
    bedrooms: count,
    bathrooms: count,
    parking: count,
    floor_area: number,
    lot_area: number,
    furnishing: z.enum(furnishings),
    amenities: list,
    nearby: list,
    video: link,
    tour: link,
    featured: z.boolean(),
    published: z.boolean(),
    images: z.array(photo).max(24),
    plans: z.array(photo).max(8),
    owner_name: short,
    owner_contact: short,
    agreement: text,
    notes: text,
  })
  .superRefine((value, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: "custom", message })
    if (value.published && !value.images.length) issue("Choose a cover photo before publishing.")
    if (value.published && ["Draft", "Archived"].includes(value.status))
      issue("Change the listing status before publishing.")
  })
const clientRecord = {
  ...contact.shape,
  email: email.or(blank),
  phone: phone.or(blank),
  source: required,
  notes: text,
  follow_up: optionalDay,
  last_contact: optionalDay,
}
export const clientSchema = z
  .object({
    ...clientRecord,
    location: short,
    budget: number,
    preferences: text,
    interests: z.array(id).max(80),
    status: z.enum(clientStatuses),
  })
  .refine((c) => c.email || c.phone, "Add an email address or phone number.")
const linked = { client_id: nullableId, property_id: nullableId }
export const leadSchema = z
  .object({
    ...clientRecord,
    ...linked,
    stage: z.enum(stages),
    preferences: z.record(short, z.union([text, number, list])).refine((v) => Object.keys(v).length <= 25),
  })
  .refine((c) => c.email || c.phone, "Add an email address or phone number.")
export const appointmentSchema = booking.extend({
  ...linked,
  ...contact.shape,
  notes: text,
  status: z.enum(appointmentStatuses),
})
export const commissionSchema = z.object({
  ...linked,
  name: required,
  property_label: required,
  price,
  rate: percentage,
  split: percentage,
  expenses: number,
  status: z.enum(["Pending", "Paid"]),
  sold_on: day,
  payment_due: day,
})
export const taskSchema = z.object({
  ...linked,
  title: required,
  kind: z.enum(taskKinds),
  priority: z.enum(priorities),
  due: day,
  completed: z.boolean(),
  notes: text,
})
export const testimonialSchema = z.object({
  name: required,
  detail: short,
  quote: text.min(3),
  rating: z.number().int().min(1).max(5),
  photo: maybePhoto,
  published: z.boolean(),
})
export const hoursSchema = z
  .object({
    days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    start: z.number().int().min(0).max(23),
    end: z.number().int().min(1).max(24),
    blocked: z.array(day).max(366),
  })
  .refine((v) => v.start < v.end, "Closing hour must be after the opening hour.")
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/)
export const contentSchema = z.object({
  business: required,
  broker: required,
  portrait: maybePhoto,
  logo: maybePhoto,
  license: short,
  registration: short,
  phone: phone.or(blank),
  email: email.or(blank),
  office: short,
  facebook: link,
  messenger: link,
  whatsapp: phone.or(blank),
  instagram: link,
  tiktok: link,
  experience: short,
  sold: short,
  happy: short,
  biography: text,
  areas: text,
  headline: required,
  intro: text,
  hero: z.array(photo).max(8),
  locations: z.array(z.object({ name: required, image: maybePhoto })).max(12),
  services: z.array(z.object({ title: required, detail: text })).max(12),
  primary: color,
  accent: color,
  background: color,
  footer: text,
  seo_title: short,
  seo_description: text,
  career: text,
  mission: text,
  certifications: text,
  expertise: text,
  hours_label: short,
  ...coordinates,
  privacy: z.string().max(30000),
  terms: z.string().max(30000),
})
export const loginSchema = z.object({ email, password: z.string().min(1).max(300) })
export const trackSchema = z.object({
  visitor: id,
  path: z
    .string()
    .max(260)
    .regex(/^\/[a-z0-9/-]*$/),
})
export const mutationSchema = z.object({
  action: z.enum([
    "save",
    "delete",
    "archive",
    "duplicate",
    "publish",
    "feature",
    "stage",
    "toggle",
    "review",
    "settings",
    "hours",
    "cleanup",
    "convert",
  ]),
  table: z.enum([
    "properties",
    "leads",
    "clients",
    "tasks",
    "commissions",
    "appointments",
    "testimonials",
    "seller_submissions",
    "website_settings",
  ]),
  id: nullableId.optional(),
  data: z.unknown().optional(),
  version: z.string().max(40).optional(),
})
export const reviewSchema = z.enum(sellerStatuses)
export const stageSchema = z.enum(stages)
