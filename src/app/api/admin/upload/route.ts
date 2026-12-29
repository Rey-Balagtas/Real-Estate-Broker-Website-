import { requireAdmin } from "@/lib/server/auth"
import { transact } from "@/lib/server/database"
import { sameOrigin, formBody, errorResponse, rateLimit, json } from "@/lib/server/http"
import { saveFile, discardFile, registerFile, mediaUrl } from "@/lib/server/media"
export async function POST(req: Request) {
  try {
    sameOrigin(req)
    await requireAdmin()
    await rateLimit(req, "media", 100)
    const data = await formBody(req),
      file = data.get("file")
    if (!(file instanceof File)) return json({ error: "Choose a photo." }, 400)
    const media = await saveFile(file, "site")
    try {
      await transact((db) => registerFile(db, media))
    } catch (e) {
      await discardFile(media)
      throw e
    }
    return json({ url: mediaUrl(media) })
  } catch (e) {
    return errorResponse(e)
  }
}
