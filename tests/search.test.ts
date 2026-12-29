import { test } from "node:test"
import assert from "node:assert/strict"
import { filterHomes, initialFilters, matchProperties } from "../src/lib/search"
import { examples } from "../src/lib/server/examples"
import { contactLinks } from "../src/lib/contact"
import { exampleContent } from "../src/lib/settings"
import { size } from "../src/lib/utils"

const homes = examples(new Date("2026-06-30T12:00:00Z"))
test("Combined filters respect the full address, price bounds, size, furnishing, and all amenities", () => {
  const first = homes[0]
  const filters = {
    ...initialFilters,
    q: "palm AR-1001",
    province: first.province,
    city: first.city,
    barangay: first.barangay,
    type: "House and Lot",
    purpose: "For Sale",
    min: "48500000",
    max: "48500000",
    status: "Available",
    furnishing: first.furnishing,
    bedrooms: "5",
    bathrooms: "5",
    floor_area: "420",
    lot_area: "560",
    amenities: "Garden|Security",
    completion: "Ready for Occupancy",
  }
  assert.deepEqual(filterHomes(homes, filters, "Featured"), [first])
  for (const miss of [
    { city: "Makati" },
    { barangay: "Bel-Air" },
    { furnishing: "Fully furnished" },
    { max: "48499999" },
    { bedrooms: "6" },
    { bathrooms: "6" },
    { floor_area: "421" },
    { lot_area: "561" },
    { amenities: "Garden|Elevator" },
    { completion: "Pre-selling" },
    { purpose: "For Rent" },
    { status: "Sold" },
  ]) {
    assert.equal(filterHomes(homes, { ...filters, ...miss }, "Newest").length, 0, JSON.stringify(miss))
  }
  const sorted = filterHomes(homes, initialFilters, "Largest Area")
  assert.equal(size(sorted[0]), Math.max(...homes.map(size)))
  const rent = filterHomes(homes, { ...initialFilters, purpose: "For Rent" }, "Highest Price")
  assert.equal(rent[0].price, 145000)
  assert.equal(rent.at(-1)?.price, 28500)
})
test("Buyer matches show exact properties first and disclose compromises for a tighter budget", () => {
  const preferences = {
    location: "Metro Manila",
    budget: 17500000,
    type: "Condominium",
    bedrooms: 2,
    amenities: ["Gym"],
    timeline: "Within 3 months",
    financing: "Bank loan",
  }
  const exact = matchProperties(homes, preferences)
  assert.ok(exact.exact)
  assert.equal(exact.results[0].property.reference, "AR-1002")
  const near = matchProperties(homes, { ...preferences, budget: 1000 })
  assert.equal(near.exact, false)
  assert.ok(near.results.every((v) => v.missing.includes("Budget") && v.property.purpose === "For Sale"))
})
test("Demo contacts stay inactive and verified channels use normalized links", () => {
  assert.deepEqual(contactLinks(exampleContent), { phone: "", email: "", messenger: "", whatsapp: "" })
  assert.deepEqual(
    contactLinks({
      ...exampleContent,
      phone: "+63 912 345 6789",
      email: "contact@broker.test",
      whatsapp: "0912 345 6789",
      messenger: "https://m.me/example",
    }),
    {
      phone: "tel:+639123456789",
      email: "mailto:contact@broker.test",
      whatsapp: "https://wa.me/639123456789",
      messenger: "https://m.me/example",
    },
  )
})
