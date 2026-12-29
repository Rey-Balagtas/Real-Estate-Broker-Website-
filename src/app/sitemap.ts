import type { MetadataRoute } from "next"
import { allowIndexing } from "@/lib/settings"
import { catalog, website } from "@/lib/server/public"
import { origin } from "@/lib/server/env"
export const dynamic = "force-dynamic"
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await website()
  if (!allowIndexing(site)) return []
  const base = origin()
  const listings = await catalog()
  return [
    ...[
      "",
      "/properties",
      "/about",
      "/buy",
      "/sell",
      "/match",
      "/mortgage-calculator",
      "/book",
      "/contact",
      "/privacy",
      "/terms",
    ].map((path) => ({ url: base + path })),
    ...listings
      .filter((p) => !p.demo)
      .map((p) => ({ url: base + "/properties/" + p.slug, lastModified: p.updated_at })),
  ]
}
