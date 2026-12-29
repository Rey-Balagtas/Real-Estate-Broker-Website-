import { transact } from "@/lib/server/database"
import { requireAdmin } from "@/lib/server/auth"
import { mutate } from "@/lib/server/mutations"
import { sameOrigin, bodyJson, json, rateLimit, errorResponse } from "@/lib/server/http"
export async function POST(req: Request) {
  try {
    sameOrigin(req)
    await requireAdmin()
    await rateLimit(req, "admin", 250, 300)
    // An authorized settings edit can contain two complete policies and service descriptions.
    const changes = await bodyJson(req, 1024 * 1024)
    const result = await transact((db) => mutate(db, changes))
    return json({ ok: true, ...result })
  } catch (e) {
    return errorResponse(e)
  }
}
