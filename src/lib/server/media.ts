import fs from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"
import { z } from "zod"
import { dataDir, isLocal } from "./env"
import { AppError, insert, now, type Database } from "./sql"
import { getSite } from "./site"
import { published } from "./properties"
import { supabase } from "./supabase"

type MediaKind = "site" | "seller"
type Media = { kind: MediaKind; id: string }
const bucket = (kind: MediaKind) => (kind === "seller" ? "seller-photos" : "broker-media")
const localFile = (media: Media) =>
  path.join(dataDir(), bucket(media.kind), z.uuid().parse(media.id) + ".webp")
export function mediaUrl(media: Media) {
  return "/api/media/" + media.id
}
export async function saveFile(file: File, kind: MediaKind) {
  if (!file.size) throw new AppError("The image arrived empty. Reselect it and try again.")
  if (file.size > 4 * 1024 * 1024) throw new AppError("Choose a photo smaller than 4 MB.", 413)
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new AppError("Select a JPEG, PNG or WebP photo.")
  const media: Media = { kind, id: crypto.randomUUID() }
  const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 30000000, failOn: "error" })
  let image: Buffer
  try {
    const meta = await input.metadata()
    if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format) || (meta.pages || 1) > 1) throw Error()
    image = await input
      .rotate()
      .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer()
  } catch {
    throw new AppError("Use a valid still image under 30 megapixels.")
  }
  if (image.length > 4194304) throw new AppError("This photo is too large. Use a smaller file.")
  if (isLocal()) {
    await fs.mkdir(path.dirname(localFile(media)), { recursive: true, mode: 0o700 })
    await fs.writeFile(localFile(media), image, { flag: "wx", mode: 0o600 })
  } else {
    const { error } = await supabase(true)
      .storage.from(bucket(kind))
      .upload(media.id + ".webp", image, { contentType: "image/webp", upsert: false })
    if (error) throw new AppError("Storage is unavailable. Please retry the upload later.", 503)
  }
  return media
}
export async function registerFile(db: Database, media: Media) {
  await insert(db, "uploads", { ...media, created_at: now() })
}
export async function discardFile(media: Media) {
  if (isLocal()) await fs.unlink(localFile(media)).catch(() => undefined)
  else
    await supabase(true)
      .storage.from(bucket(media.kind))
      .remove([media.id + ".webp"])
}
export async function checkAssets(db: Database, urls: string[]) {
  for (const url of new Set(urls.filter(Boolean))) {
    if (/^\/images\/\d+\.webp$/.test(url)) {
      try {
        await fs.access(path.join(process.cwd(), "public", url))
      } catch {
        if (isLocal()) throw new AppError("Sample image was not found.")
      }
    } else {
      const id = url.split("/").at(-1)!
      if (!(await db.query("select id from uploads where kind='site' and id=$1", [id])).length)
        throw new AppError("This file cannot be used in public content.")
    }
  }
}
export async function canShow(db: Database, media: Media) {
  if (media.kind !== "site") return false
  const url = mediaUrl(media)
  if (
    (
      await db.query(
        "select i.id from property_images i join properties p on p.id=i.property_id where " +
          published +
          " and i.url=$1 limit 1",
        [url],
      )
    ).length
  )
    return true
  if ((await db.query("select id from testimonials where published and photo=$1 limit 1", [url])).length)
    return true
  const { content: c } = await getSite(db)
  return [c.logo, c.portrait, ...c.hero, ...c.locations.map((l) => l.image)].includes(url)
}
export async function loadFile(media: Media) {
  if (isLocal()) return fs.readFile(localFile(media))
  const { data, error } = await supabase(true)
    .storage.from(bucket(media.kind))
    .download(media.id + ".webp")
  if (error || !data) throw new AppError("File not found.", 404)
  return Buffer.from(await data.arrayBuffer())
}
export async function brochureImage(url: string) {
  if (/^\/images\/\d+\.webp$/.test(url)) return fs.readFile(path.join(process.cwd(), "public", url))
  const id = z.uuid().parse(url.split("/").at(-1))
  return loadFile({ kind: "site", id })
}
