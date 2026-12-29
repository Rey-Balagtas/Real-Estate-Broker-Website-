import type { Insights, Reminder } from "./server/insights"
export const propertyTypes = [
  "House and Lot",
  "Condominium",
  "Residential Lot",
  "Commercial Property",
  "Agricultural Land",
] as const
export const browseTypes = [...propertyTypes, "Rental Property", "Pre-selling Property"] as const
export const purposes = ["For Sale", "For Rent"] as const
export const completions = ["Ready for Occupancy", "Pre-selling"] as const
export const statuses = [
  "Draft",
  "Available",
  "Reserved",
  "Under Negotiation",
  "Sold",
  "Rented",
  "Archived",
] as const
export const furnishings = ["Unfurnished", "Semi-furnished", "Fully furnished", "Not applicable"] as const
export const stages = [
  "New Lead",
  "Contacted",
  "Interested",
  "Viewing Scheduled",
  "Negotiation",
  "Reserved",
  "Closed Deal",
  "Lost Lead",
] as const
export const appointmentKinds = ["In-person viewing", "Online consultation", "Office consultation"] as const
export const appointmentStatuses = ["Requested", "Approved", "Cancelled", "Completed"] as const
export const taskKinds = [
  "Follow-up",
  "Property viewing",
  "Document deadline",
  "Payment reminder",
  "Personal",
] as const
export const priorities = ["High", "Normal", "Low"] as const
export const clientStatuses = ["Prospect", "Active", "Inactive"] as const
export const sellerStatuses = ["Pending", "Reviewing", "Accepted", "Declined"] as const
export const contactMethods = ["Phone", "Email", "Messenger", "WhatsApp"] as const
export const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const
export const fields = {
  broker: "[BROKER_NAME]",
  business: "[BUSINESS_NAME]",
  portrait: "[BROKER_PROFILE_PHOTO]",
  logo: "[BUSINESS_LOGO]",
  license: "[PRC_LICENSE_NUMBER]",
  registration: "[DHSUD_REGISTRATION_NUMBER_IF_APPLICABLE]",
  phone: "[PHONE_NUMBER]",
  email: "[EMAIL_ADDRESS]",
  office: "[OFFICE_ADDRESS]",
  facebook: "[FACEBOOK_PAGE]",
  messenger: "[MESSENGER_LINK]",
  whatsapp: "[WHATSAPP_NUMBER]",
  instagram: "[INSTAGRAM_LINK]",
  tiktok: "[TIKTOK_LINK]",
  experience: "[YEARS_OF_EXPERIENCE]",
  sold: "[PROPERTIES_SOLD]",
  happy: "[HAPPY_CLIENTS]",
  biography: "[BROKER_BIOGRAPHY]",
  areas: "[SERVICE_AREAS]",
} as const
export type PropertyType = (typeof propertyTypes)[number]
export type Stage = (typeof stages)[number]
export type AppointmentStatus = (typeof appointmentStatuses)[number]
export type Entry = { id: string; demo: boolean; created_at: string }
export type Dated = Entry & { updated_at: string }
export type Property = Dated & {
  reference: string
  slug: string
  title: string
  description: string
  type: PropertyType
  purpose: (typeof purposes)[number]
  completion: (typeof completions)[number]
  status: (typeof statuses)[number]
  price: number
  province: string
  city: string
  barangay: string
  address: string
  latitude: number
  longitude: number
  bedrooms: number
  bathrooms: number
  floor_area: number
  lot_area: number
  parking: number
  furnishing: (typeof furnishings)[number]
  amenities: string[]
  nearby: string[]
  video: string
  tour: string
  featured: boolean
  published: boolean
  images: string[]
  plans: string[]
}
export type Owner = { owner_name: string; owner_contact: string; agreement: string; notes: string }
export type Listing = Property & Owner
export type Contact = { name: string; email: string; phone: string }
export type Client = Dated &
  Contact & {
    location: string
    budget: number
    preferences: string
    interests: string[]
    source: string
    status: (typeof clientStatuses)[number]
    notes: string
    follow_up: string
    last_contact: string
  }
export type Linked = { property_id: string | null; client_id: string | null }
export type Lead = Dated &
  Contact &
  Linked & {
    property_label: string
    source: string
    stage: Stage
    preferences: Record<string, string | number | string[]>
    notes: string
    follow_up: string
    last_contact: string
  }
export type Inquiry = Entry &
  Linked & {
    property_label: string
    lead_id: string | null
    message: string
    source: string
    delivery: string
  }
export type Seller = Entry & {
  lead_id: string | null
  client_id: string | null
  type: PropertyType
  location: string
  lot_area: number
  floor_area: number
  expected_price: number
  description: string
  contact_method: string
  photos: string[]
  status: (typeof sellerStatuses)[number]
}
export type Appointment = Dated &
  Linked &
  Contact & {
    lead_id: string | null
    property_label: string
    kind: (typeof appointmentKinds)[number]
    day: string
    slot: string
    notes: string
    status: AppointmentStatus
  }
export type Commission = Dated &
  Linked & {
    property_label: string
    name: string
    price: number
    rate: number
    split: number
    expenses: number
    status: "Pending" | "Paid"
    sold_on: string
    payment_due: string
  }
export type Task = Dated &
  Linked & {
    title: string
    kind: (typeof taskKinds)[number]
    priority: (typeof priorities)[number]
    due: string
    completed: boolean
    notes: string
  }
export type Testimonial = Dated & {
  name: string
  detail: string
  quote: string
  rating: number
  photo: string
  published: boolean
}
export type Activity = Entry & { label: string }
export type TrackingEvent = Entry & {
  visitor: string
  event: "visit" | "property" | "inquiry" | "booking"
  property_id: string | null
  location: string
  category: string
  path: string
}
export type WorkingHours = { days: number[]; start: number; end: number; blocked: string[] }
export type Content = Record<keyof typeof fields, string> & {
  headline: string
  intro: string
  hero: string[]
  locations: { name: string; image: string }[]
  primary: string
  accent: string
  background: string
  footer: string
  seo_title: string
  seo_description: string
  services: { title: string; detail: string }[]
  mission: string
  career: string
  certifications: string
  expertise: string
  hours_label: string
  latitude: number
  longitude: number
  privacy: string
  terms: string
}
export type Site = { content: Content; hours: WorkingHours; demo: boolean; updated_at: string }
export type Matching = {
  location: string
  budget: number
  type: string
  bedrooms: number
  amenities: string[]
  timeline: string
  financing: string
}
export type Schedule = { day: string; slot: string }
export const adminSections = {
  dashboard: "Dashboard",
  properties: "Properties",
  leads: "Leads",
  clients: "Clients",
  appointments: "Appointments",
  pipeline: "Sales Pipeline",
  commissions: "Commissions",
  tasks: "Tasks",
  brochures: "Brochure Generator",
  analytics: "Analytics",
  testimonials: "Testimonials",
  content: "Website Content",
  settings: "Settings",
} as const
export type Section = keyof typeof adminSections
export type AdminData = {
  site: Site
  properties: Listing[]
  clients: Client[]
  leads: Lead[]
  inquiries: Inquiry[]
  sellers: Seller[]
  appointments: Appointment[]
  commissions: Commission[]
  tasks: Task[]
  testimonials: Testimonial[]
  reminders: Reminder[]
  insights: Insights | null
  local: boolean
  emailConfigured: boolean
  sampleCount: number
}
export type Report = {
  from: string
  to: string
  sample: boolean
  visitors: number
  views: number
  converted: number
  pages: number
  top: { property_id: string | null; location: string; category: string; views: number; inquiries: number }[]
}
export type PublicCatalog = { properties: Property[]; testimonials: Testimonial[] }
