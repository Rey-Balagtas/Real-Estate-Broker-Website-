import {
  stages,
  taskKinds,
  type Client,
  type Lead,
  type Appointment,
  type Commission,
  type Task,
} from "../domain"
import { addDays, labelOf, manilaDay, dayOfWeek, slotOf } from "../utils"
import { type Database, insert, activity } from "./sql"
import { saveListing } from "./properties"
import { examples } from "./examples"

const names = [
  "Mara Villanueva",
  "Rafael Dizon",
  "Nicole Ramos",
  "Joaquin Castro",
  "Jasmin Yu",
  "Luis Mercado",
  "Sofia Bautista",
  "Carlos Navarro",
  "Celine Santiago",
  "Paulo Rivera",
  "Kara Torres",
  "Martin Go",
  "Angela Tan",
  "Daniel Lim",
  "Sabrina Flores",
]
const reviews = [
  [
    "Homebuyer in Alabang",
    "We had one weekend in Manila to look at houses. Isabel arranged three viewings in the same neighborhood and helped us compare the school runs before we chose.",
  ],
  [
    "Condo owner in Makati",
    "I was selling from overseas. The regular updates and clear checklist made it easy to know which documents I had to send and when.",
  ],
  [
    "First-time buyer in Pasig",
    "Isabel explained the association dues and parking costs at each building. We understood the monthly budget before making an offer.",
  ],
  [
    "Investor in Cebu",
    "The rental comparisons answered my questions about furnishing and vacancy. I appreciated being able to review the figures in my own time.",
  ],
  [
    "Homeowner in Laguna",
    "From the first photos through the handover, every visit was coordinated around our family’s schedule.",
  ],
  [
    "Buyer in Tagaytay",
    "We looked at several lots and found one that suited the house we wanted to build. The second visit after the rain was particularly useful.",
  ],
]
export async function seedDemo(db: Database) {
  const at = new Date(),
    today = manilaDay(at)
  const base = (daysAgo: number) => {
    const created_at = new Date(at.valueOf() - daysAgo * 86400000).toISOString()
    return { id: crypto.randomUUID(), demo: true, created_at, updated_at: created_at }
  }
  const homes = examples(at)
  for (const p of homes) await saveListing(db, p)
  const clients: Client[] = []
  const leads: Lead[] = []
  for (let i = 0; i < 15; i++) {
    const p = homes[i]
    const c: Client = {
      ...base(27 + i * 5),
      name: names[i],
      email: "client" + (i + 1) + "@example.com",
      phone: "+63 900 000 " + String(i + 1).padStart(4, "0"),
      location: p.city,
      budget: Math.ceil(p.price * 1.1),
      preferences: p.type + " with " + p.amenities[0].toLowerCase(),
      interests: [p.id],
      source: ["Referral", "Website", "Facebook", "Walk-in"][i % 4],
      status: i % 3 ? "Active" : "Prospect",
      notes: "Sample client. Prefers a call after lunch.",
      follow_up: addDays(today, i - 2),
      last_contact: addDays(today, -i - 1),
    }
    clients.push(c)
    await insert(db, "clients", c)
  }
  for (let i = 0; i < 25; i++) {
    const c = clients[i % clients.length],
      p = homes[i % homes.length]
    const lead: Lead = {
      ...base(i * 4),
      client_id: c.id,
      property_id: p.id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      property_label: labelOf(p),
      source: ["Property inquiry", "Contact form", "Booking", "Property match", "Facebook"][i % 5],
      stage: stages[i % stages.length],
      preferences: { location: c.location, budget: c.budget, type: p.type },
      notes: "Sample inquiry. Share a brochure before the next call.",
      follow_up: addDays(today, i - 3),
      last_contact: i ? addDays(today, -i) : "",
    }
    leads.push(lead)
    await insert(db, "leads", lead)
    await insert(db, "inquiries", {
      id: crypto.randomUUID(),
      lead_id: lead.id,
      client_id: c.id,
      property_id: p.id,
      property_label: labelOf(p),
      source: lead.source,
      message: [
        "Could you send me the latest price and payment terms?",
        "Can we schedule a video walk-through next week?",
        "Please share the floor area and parking details.",
        "I’m interested in similar properties nearby.",
        "Is this property still available for a viewing?",
      ][i % 5],
      delivery: "Sample only",
      demo: true,
      created_at: lead.created_at,
    })
  }
  for (let i = 0; i < 10; i++) {
    const c = clients[i],
      l = leads[i]
    let day = addDays(today, i)
    if (!dayOfWeek(day)) day = addDays(day, 1)
    const appointment: Appointment = {
      ...base(10 - i),
      day,
      slot: slotOf(10 + (i % 6)),
      lead_id: l.id,
      client_id: c.id,
      property_id: l.property_id,
      property_label: l.property_label,
      name: c.name,
      email: c.email,
      phone: c.phone,
      kind: i % 3 === 1 ? "Online consultation" : i % 3 === 2 ? "Office consultation" : "In-person viewing",
      notes: "Sample appointment. Confirm the meeting point.",
      status: i % 3 ? "Approved" : "Requested",
    }
    await insert(db, "appointments", appointment)
    const task: Task = {
      ...base(i + 3),
      title:
        [
          "Follow up with ",
          "Confirm viewing with ",
          "Review title documents for ",
          "Check payment with ",
          "Prepare notes for ",
        ][i % 5] + c.name,
      property_id: l.property_id,
      client_id: c.id,
      notes: "Sample reminder for " + l.property_label,
      priority: i % 3 === 0 ? "High" : "Normal",
      due: addDays(today, i - 2),
      completed: false,
      kind: taskKinds[i % 5],
    }
    await insert(db, "tasks", task)
  }
  const sold = [
    "Lakeview Townhouse",
    "BGC Garden Flat",
    "Manila Bay Studio",
    "Palm Court Lot",
    "Magallanes Duplex",
    "Cedar Lane House",
    "Ortigas Loft",
    "Marina Suites",
  ]
  for (let i = 0; i < 8; i++) {
    const sold_on = addDays(today, -i * 26)
    const item: Commission = {
      ...base(i * 26),
      property_id: null,
      client_id: clients[i].id,
      property_label: sold[i],
      name: clients[i].name,
      price: [12400000, 19200000, 6100000, 3850000, 22000000, 14200000, 8100000, 6750000][i],
      rate: i % 3 ? 3 : 4,
      split: i % 2 ? 20 : 0,
      expenses: 8000 + i * 600,
      status: i === 1 || i === 2 ? "Pending" : "Paid",
      sold_on,
      payment_due: addDays(sold_on, 60),
    }
    await insert(db, "commissions", item)
  }
  for (const [i, [detail, quote]] of reviews.entries()) {
    await insert(db, "testimonials", {
      ...base(i + 1),
      name: names[i].split(" ")[0] + " " + names[i].split(" ")[1][0] + ".",
      detail,
      quote,
      rating: 5,
      photo: "",
      published: true,
    })
  }
  for (let i = 0; i < 360; i++) {
    const p = homes[(i * 7) % homes.length],
      created_at = base((i * 13) % 113).created_at
    const visitor = "sample-" + (i % 213)
    const row = { visitor, location: p.city, category: p.type, property_id: p.id, demo: true, created_at }
    await insert(db, "analytics", {
      ...row,
      id: crypto.randomUUID(),
      event: "visit",
      path: "/",
      property_id: null,
      category: "",
      location: "",
    })
    if (i % 3 !== 1)
      await insert(db, "analytics", {
        ...row,
        id: crypto.randomUUID(),
        event: "property",
        path: "/properties/" + p.slug,
      })
    if (i < 25)
      await insert(db, "analytics", {
        ...row,
        id: crypto.randomUUID(),
        event: i < 10 ? "booking" : "inquiry",
        path: "/contact",
      })
  }
  await activity(db, "Viewing request for " + homes[0].title, true)
  await activity(db, "New inquiry from " + clients[0].name, true)
  await activity(db, "Published " + homes[1].title, true)
}
