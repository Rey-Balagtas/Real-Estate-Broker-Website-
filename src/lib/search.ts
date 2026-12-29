import { type Matching, type Property } from "./domain"
import { size } from "./utils"
export const orderings = ["Featured", "Newest", "Lowest Price", "Highest Price", "Largest Area"] as const
export const initialFilters = {
  q: "",
  location: "",
  province: "",
  city: "",
  barangay: "",
  type: "",
  min: "",
  max: "",
  purpose: "",
  completion: "",
  bedrooms: "",
  bathrooms: "",
  floor_area: "",
  lot_area: "",
  furnishing: "",
  amenities: "",
  status: "",
}
export type Filters = typeof initialFilters
export function filterHomes(homes: Property[], f: Filters, order: string) {
  const keywords = f.q.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const amenities = f.amenities.split("|").filter(Boolean)
  return homes
    .filter((p) => {
      if (f.location && ![p.province, p.city, p.barangay].includes(f.location)) return false
      for (const key of [
        "province",
        "city",
        "barangay",
        "purpose",
        "completion",
        "furnishing",
        "type",
        "status",
      ] as const)
        if (f[key] && p[key] !== f[key]) return false
      for (const key of ["bedrooms", "bathrooms", "floor_area", "lot_area"] as const)
        if (f[key] && p[key] < +f[key]) return false
      if ((f.min && p.price < +f.min) || (f.max && p.price > +f.max)) return false
      if (!amenities.every((amenity) => p.amenities.includes(amenity))) return false
      if (!keywords.length) return true
      const haystack = [
        p.title,
        p.type,
        p.reference,
        p.description,
        p.address,
        p.city,
        p.barangay,
        p.province,
        p.completion,
        p.purpose,
        ...p.amenities,
        ...p.nearby,
      ]
        .join(" ")
        .toLowerCase()
      return keywords.every((word) => haystack.includes(word))
    })
    .sort((a, b) => {
      if (order === "Lowest Price") return a.price - b.price
      if (order === "Highest Price") return b.price - a.price
      if (order === "Largest Area") return size(b) - size(a)
      const recent = b.created_at.localeCompare(a.created_at)
      if (order === "Newest") return recent
      return Number(b.featured) - Number(a.featured) || recent
    })
}
export function matchProperties(homes: Property[], m: Matching) {
  const ranked = homes
    .filter((p) => ["Available", "Under Negotiation"].includes(p.status) && p.purpose === "For Sale")
    .map((property) => {
      const p = property
      const tests: [boolean, number, string][] = []
      if (m.location) tests.push([[p.city, p.province, p.barangay].includes(m.location), 4, "Location"])
      if (m.type) tests.push([m.type === p.type, 4, "Property type"])
      if (m.budget) tests.push([p.price <= m.budget, 5, "Budget"])
      if (m.bedrooms) tests.push([p.bedrooms >= m.bedrooms, 3, "Bedrooms"])
      for (const amenity of m.amenities) tests.push([p.amenities.includes(amenity), 1, amenity])
      if (m.timeline === "Within 3 months")
        tests.push([p.completion === "Ready for Occupancy", 2, "Ready for occupancy"])
      const missing = tests.filter(([pass]) => !pass).map(([, , label]) => label)
      const score = tests.reduce((sum, [pass, weight]) => sum + (pass ? weight : 0), 0)
      return { property, score, missing }
    })
    .sort((a, b) => b.score - a.score)
  const exact = ranked.filter((x) => !x.missing.length)
  return { exact: !!exact.length, results: (exact.length ? exact : ranked).slice(0, 3) }
}
