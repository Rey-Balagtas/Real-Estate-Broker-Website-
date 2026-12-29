import { inquiryReference } from "@/lib/utils"
import { requestSchema } from "@/lib/validation"
import { transact } from "@/lib/server/database"
import { createHash } from "node:crypto"
import { receiveOnce } from "@/lib/server/requests"
import { notifyBroker } from "@/lib/server/mail"
import { bodyJson, parseJson, formBody, sameOrigin, errorResponse, json, rateLimit } from "@/lib/server/http"
import { saveFile, mediaUrl, discardFile, registerFile } from "@/lib/server/media"
import { AppError } from "@/lib/server/sql"
export async function POST(req: Request) {
  const uploads: Awaited<ReturnType<typeof saveFile>>[] = []
  let saved = false
  try {
    sameOrigin(req)
    await rateLimit(req, "forms", 12, 600)
    const form = req.headers.get("content-type")?.startsWith("multipart/form-data")
      ? await formBody(req)
      : null
    const data = requestSchema.parse(form ? parseJson(String(form.get("payload"))) : await bodyJson(req))
    const files = form?.getAll("photos") || []
    if (files.length > 5 || (files.length && data.action !== "seller"))
      throw new AppError("Choose up to five property photos.")
    // The key belongs to this form instance. An edited field or photo makes
    // a different request. Analytics preferences do not affect retries.
    const digest = data.submission_key
      ? createHash("sha256").update(JSON.stringify({ ...data, visitor: undefined }))
      : undefined
    for (const file of files) {
      if (!(file instanceof File)) throw new AppError("Choose a photo file.")
      if (digest)
        digest.update(
          createHash("sha256")
            .update(new Uint8Array(await file.arrayBuffer()))
            .digest(),
        )
      uploads.push(await saveFile(file, "seller"))
    }
    const result = await transact(async (db) => {
      const result = await receiveOnce(db, data, uploads.map(mediaUrl), digest?.digest("hex"))
      if (!result.duplicate) for (const media of uploads) await registerFile(db, media)
      return result
    })
    if (result.duplicate) {
      await Promise.allSettled(uploads.map(discardFile))
      return json({
        ok: true,
        reference: inquiryReference(result.previous.id),
        delivery: result.previous.delivery,
        property: result.previous.property_label,
        duplicate: true,
      })
    }
    const { details } = result
    saved = true
    const delivery = await notifyBroker(details)
    return json(
      {
        ok: true,
        reference: inquiryReference(details.id),
        delivery,
        property: details.property_label,
      },
      201,
    )
  } catch (e) {
    if (!saved) await Promise.allSettled(uploads.map(discardFile))
    return errorResponse(e)
  }
}
