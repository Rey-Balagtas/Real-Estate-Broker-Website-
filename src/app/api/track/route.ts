import { trackSchema } from "@/lib/validation"
import { transact } from "@/lib/server/database"
import { publicProperties } from "@/lib/server/properties"
import { bodyJson, sameOrigin, rateLimit, json, errorResponse } from "@/lib/server/http"
import { track } from "@/lib/server/requests"
export async function POST(req: Request) {
  try {
    sameOrigin(req)
    await rateLimit(req, "events", 180, 60)
    const { visitor, path } = trackSchema.parse(await bodyJson(req))
    const slug = path.match(/^\/properties\/([a-z0-9-]+)$/)?.[1]
    if (
      !slug &&
      !/^\/(properties|buy|sell|about|contact|mortgage-calculator|book|match|privacy|terms|favorites|compare)?$/.test(
        path,
      )
    )
      return json({ error: "Unknown page." }, 404)
    await transact(async (db) => {
      const property = slug ? (await publicProperties(db, { slug }))[0] : undefined
      if (!slug || property) await track(db, property ? "property" : "visit", visitor, path, property)
    })
    return json({ ok: true })
  } catch (e) {
    return errorResponse(e)
  }
}
