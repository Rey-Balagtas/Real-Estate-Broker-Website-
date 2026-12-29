import "server-only"
import { cache } from "react"
import { read } from "./database"
import { publicProperties, publicReviews } from "./properties"
import { getSite } from "./site"

export const website = cache(() => read((db) => getSite(db)))
export const catalog = cache(() => read((db) => publicProperties(db)))
export const propertyBySlug = cache(
  async (slug: string) => (await read((db) => publicProperties(db, { slug })))[0],
)
export const reviews = cache(() => read((db) => publicReviews(db)))
