import { fields, type Content, type Site, type WorkingHours } from "./domain"
import { asset, isEmpty } from "./utils"

export const workingHours: WorkingHours = { days: [1, 2, 3, 4, 5, 6], start: 9, end: 17, blocked: [] }
const placeholderFields = Object.fromEntries(
  Object.entries(fields).map(([key, value]) => [key, value]),
) as Record<keyof typeof fields, string>
export const defaults: Content = {
  ...placeholderFields,
  logo: "",
  portrait: "",
  registration: "",
  phone: "",
  email: "",
  facebook: "",
  messenger: "",
  whatsapp: "",
  tiktok: "",
  instagram: "",
  primary: "#10263D",
  accent: "#C5A572",
  background: "#FAF9F6",
  hero: [],
  headline: "Find a Place You’ll\nLove Coming Home To",
  intro: "Explore handpicked homes, condominiums, and investment properties across the Philippines.",
  locations: [],
  services: [
    {
      title: "Personalized assistance",
      detail: "Talk directly with your broker from the first call through closing.",
    },
    {
      title: "Property matching",
      detail: "Shortlist homes that fit your budget, commute, and everyday routines.",
    },
    {
      title: "Documentation assistance",
      detail: "Keep track of the records, signatures, and next steps for your transaction.",
    },
    {
      title: "Coordinated viewings",
      detail: "Visit several properties in a single trip or arrange a video walkthrough.",
    },
    {
      title: "After-sales support",
      detail: "Get help coordinating handover, utility transfers, and move-in details.",
    },
  ],
  mission: "To help you make an informed property decision at your own pace.",
  career: "",
  certifications: "",
  expertise: "Residential sales, Property leasing, Investment property",
  hours_label: "Monday to Saturday, 9 AM to 5 PM",
  latitude: 14.5547,
  longitude: 121.0244,
  footer: "Independent real estate services in the Philippines.",
  seo_title: "Properties for sale and rent in the Philippines",
  seo_description:
    "Browse homes, condominiums and land in the Philippines. Compare properties and request a private viewing.",
  privacy:
    "Privacy policy template. Replace before launch.\n\nWe use the contact details, property preferences, photographs, and appointment information you submit to respond to your requests and coordinate brokerage services. Saved homes and comparisons stay in your browser. We count page views using a random session identifier. Turn analytics off in the footer to stop counting your visits.\n\nContact the broker to ask about, correct, or request deletion of your information. Before launch, specify the business identity, contact, processors, retention periods, data subject rights and complaint procedures.",
  terms:
    "Terms template. Replace before launch.\n\nAvailability, photographs, specifications and prices are subject to confirmation by the owner. A viewing request does not reserve a property. Estimates are illustrative and do not constitute a financing offer. Please verify all details before making a commitment.",
}
export const exampleContent: Content = {
  ...defaults,
  business: "Aurea Realty",
  broker: "Isabel Reyes",
  portrait: asset(20022702),
  license: "DEMO-000000",
  registration: "DEMO-0000",
  office: "Sample Suite 12, Ayala Avenue, Makati City, Metro Manila",
  phone: "+63 900 000 0000",
  email: "isabel@example.com",
  experience: "12",
  sold: "185",
  happy: "160",
  biography:
    "I’m Isabel, an independent broker based in Makati. Whether you’re finding a first home or selling a family property, I’ll help you weigh the neighborhood, the numbers, and the details that matter to you.",
  career:
    "I began in residential leasing in Makati and later moved into family homes and provincial retreats. Today I work one-on-one with buyers, owners, and Filipinos based overseas.",
  certifications: "Residential brokerage training (sample), Property marketing workshop (sample)",
  areas: "Metro Manila, Cavite, Laguna, Batangas, Rizal, Pampanga, Cebu",
  hero: [asset(31817157), asset(36676879), asset(26859066)],
  locations: [
    { name: "Metro Manila", image: asset(20835811) },
    { name: "Cavite", image: asset(8705705) },
    { name: "Cebu", image: asset(36703366) },
    { name: "Batangas", image: asset(29827505) },
  ],
}
export function newSite(sample: boolean): Site {
  return {
    content: structuredClone(sample ? exampleContent : defaults),
    hours: structuredClone(workingHours),
    demo: sample,
    updated_at: new Date().toISOString(),
  }
}
export function clearExamples(current: Content) {
  const clean = structuredClone(current)
  for (const key of Object.keys(clean) as (keyof Content)[]) {
    if (JSON.stringify(current[key]) === JSON.stringify(exampleContent[key]))
      Object.assign(clean, { [key]: structuredClone(defaults[key]) })
  }
  // Removing only unchanged sample entries also handles reordered slides
  // and mixed galleries containing photos the broker uploaded.
  clean.hero = current.hero.filter((image) => !exampleContent.hero.includes(image))
  clean.locations = current.locations.flatMap((location) => {
    const example = exampleContent.locations.find((sample) => sample.image === location.image)
    if (!example) return [location]
    return location.name === example.name ? [] : [{ name: location.name, image: "" }]
  })
  return clean
}

export function readiness(site: Site) {
  const c = site.content
  const supplied = (key: "business" | "broker" | "phone" | "email" | "license" | "privacy" | "terms") =>
    !isEmpty(c[key]) && c[key] !== exampleContent[key] && c[key] !== defaults[key]
  return [
    {
      title: "Enter your business and broker names",
      done: supplied("business") && supplied("broker"),
      section: "Broker profile",
    },
    { title: "Add your PRC license number", done: supplied("license"), section: "Credentials" },
    {
      title: "Set a public phone number or email",
      done: supplied("phone") || supplied("email"),
      section: "Contacts",
    },
    {
      title: "Replace the privacy and terms templates",
      done: supplied("privacy") && supplied("terms"),
      section: "Policies",
    },
    { title: "Remove fictional sample content", done: !site.demo, section: "Cleanup" },
  ]
}
export function allowIndexing(site: Site) {
  return readiness(site).every((item) => item.done)
}
