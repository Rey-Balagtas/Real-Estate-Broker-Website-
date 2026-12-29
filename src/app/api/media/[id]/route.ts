import { z } from "zod"
import sharp from "sharp"
import { imageWidths } from "@/lib/image-widths"
import { read } from "@/lib/server/database"
import { session } from "@/lib/server/auth"
import { canShow, loadFile } from "@/lib/server/media"
import { json, errorResponse } from "@/lib/server/http"
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    if (!z.uuid().safeParse(id).success) return json({ error: "Not found." }, 404)
    const media = await read(async (db) => {
      const [asset] = await db.query<{ id: string; kind: "site" | "seller" }>(
        "select id,kind from uploads where id=$1",
        [id],
      )
      return asset ? { asset, visible: await canShow(db, asset) } : null
    })
    if (!media || (!media.visible && !(await session()))) return json({ error: "Not found." }, 404)
    const width = Number(new URL(req.url).searchParams.get("w"))
    if (width !== 0 && !imageWidths.includes(width)) return json({ error: "Unsupported image size." }, 400)
    const headers = new Headers({
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    })
    // UUIDs identify immutable files. Even conditional requests must check the
    // current publication state before the browser can reuse a cached image.
    if (media.visible) {
      const etag = '"' + id + "-" + width + '"'
      headers.set("Cache-Control", "private, no-cache, must-revalidate")
      headers.set("ETag", etag)
      if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers })
    }
    const source = await loadFile(media.asset)
    const result =
      width && width < 2400
        ? await sharp(source).resize({ width, withoutEnlargement: true }).webp({ quality: 83 }).toBuffer()
        : source
    return new Response(new Uint8Array(result), { headers })
  } catch (e) {
    return errorResponse(e)
  }
}
