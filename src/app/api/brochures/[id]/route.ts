import { z } from "zod"
import { read } from "@/lib/server/database"
import { requireAdmin } from "@/lib/server/auth"
import { origin, isLocal } from "@/lib/server/env"
import { publicProperties, adminProperties } from "@/lib/server/properties"
import { getSite } from "@/lib/server/site"
import { brochure } from "@/lib/server/brochure"
import { errorResponse, json, rateLimit } from "@/lib/server/http"
export const runtime = "nodejs"
export const maxDuration = 30
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params,
      url = new URL(req.url)
    if (!z.uuid().safeParse(id).success) return json({ error: "Listing not found." }, 404)
    const preview = url.searchParams.get("preview") === "1"
    if (preview) await requireAdmin()
    else await rateLimit(req, "pdf", 30)
    const { property, site } = await read(async (db) => ({
      property: (await (preview ? adminProperties(db, { id }) : publicProperties(db, { id })))[0],
      site: await getSite(db),
    }))
    if (!property) return json({ error: "Listing not found." }, 404)
    const host = isLocal() && !process.env.SITE_URL ? url.origin : origin()
    const pdf = await brochure(property, site, host + "/properties/" + property.slug)
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition":
          (url.searchParams.get("download") === "1" ? "attachment" : "inline") +
          '; filename="' +
          property.reference +
          '.pdf"',
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex",
      },
    })
  } catch (e) {
    return errorResponse(e)
  }
}
