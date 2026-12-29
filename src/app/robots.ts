import type { MetadataRoute } from "next"
import { allowIndexing } from "@/lib/settings"
import { website } from "@/lib/server/public"
import { origin } from "@/lib/server/env"
export const dynamic = "force-dynamic"
export default async function robots(): Promise<MetadataRoute.Robots> {
  const site = await website()
  return {
    rules: [
      {
        userAgent: "*",
        disallow: !allowIndexing(site)
          ? "/"
          : ["/admin", "/api/admin", "/api/auth", "/api/requests", "/api/track", "/favorites", "/compare"],
      },
    ],
    sitemap: origin() + "/sitemap.xml",
  }
}
