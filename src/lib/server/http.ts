import { createHash } from "node:crypto"
import { ZodError } from "zod"
import { isLocal, origin } from "./env"
import { AppError, now } from "./sql"
import { transact } from "./database"

export const hash = (secret: string) => createHash("sha256").update(secret).digest("hex")
export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } })
}
export function errorResponse(e: unknown) {
  if (e instanceof AppError) return json({ error: e.message }, e.status)
  if (e instanceof ZodError) {
    const problem = e.issues[0]
    return json(
      {
        error:
          (problem.path.length ? problem.path.join(" ").replaceAll("_", " ") + ". " : "") + problem.message,
      },
      422,
    )
  }
  const code = (e as { code?: string })?.code
  if (code === "23505" || (e instanceof Error && e.message.includes("UNIQUE constraint failed"))) {
    return json({ error: "This value is already in use. Refresh the page and try again." }, 409)
  }
  if (code === "23503" || (e instanceof Error && e.message.includes("FOREIGN KEY constraint failed")))
    return json({ error: "A linked record has changed. Refresh and try again." }, 409)
  console.error("Request failed", code ?? (e instanceof Error ? e.name : "ServerError"))
  return json({ error: "The request could not be completed. Please try again." }, 500)
}
export function sameOrigin(req: Request) {
  const from = req.headers.get("origin")
  const local = isLocal()
  const allowed = local && !process.env.SITE_URL ? new URL(req.url).origin : origin()
  if (
    !from ||
    (from !== allowed &&
      !(
        local &&
        !process.env.SITE_URL &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(from) &&
        new URL(from).host === req.headers.get("host")
      ))
  )
    throw new AppError("Request origin was rejected.", 403)
}
export async function rateLimit(req: Request, scope: string, max: number, period = 600) {
  const trusted = process.env.VERCEL ? "x-vercel-forwarded-for" : process.env.TRUSTED_PROXY_HEADER
  const ip = (trusted ? req.headers.get(trusted)?.split(",")[0].trim() : null) || "local"
  const key = hash(scope + "|" + ip + "|" + Math.floor(Date.now() / (1000 * period)))
  const hits = await transact(async (db) => {
    await db.query("delete from rate_limits where expires_at < $1", [now()])
    const [row] = await db.query<{ hits: number }>(
      "insert into rate_limits(scope,hits,expires_at) values ($1,1,$2) on conflict(scope) do update set hits=rate_limits.hits+1 returning hits",
      [key, new Date(Date.now() + period * 1000).toISOString()],
    )
    return row.hits
  })
  if (hits > max) throw new AppError("Too many requests. Please wait a few minutes before trying again.", 429)
}
export async function limitedBody(req: Request, limit = 100000) {
  const tooLarge = () =>
    new AppError(
      req.headers.get("content-type")?.startsWith("multipart/form-data")
        ? "This upload is too large. Please choose smaller images."
        : "This request is too large. Shorten the text and try again.",
      413,
    )
  if (Number(req.headers.get("content-length")) > limit) throw tooLarge()
  if (!req.body) throw new AppError("Please include a request body.")
  const reader = req.body.getReader(),
    chunks: Uint8Array[] = []
  let length = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    length += value.length
    if (length > limit) {
      await reader.cancel()
      throw tooLarge()
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks)
}
export function parseJson(raw: string) {
  try {
    return JSON.parse(raw) as unknown
  } catch {
    throw new AppError("Malformed request.")
  }
}
export async function bodyJson(req: Request, limit?: number) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    throw new AppError("Expected a JSON request.", 415)
  return parseJson((await limitedBody(req, limit)).toString("utf8"))
}
export async function formBody(req: Request) {
  const type = req.headers.get("content-type") || ""
  if (!type.startsWith("multipart/form-data")) throw new AppError("Expected a form upload.", 415)
  const bytes = await limitedBody(req, 4194304)
  try {
    return await new Response(new Uint8Array(bytes), { headers: { "Content-Type": type } }).formData()
  } catch {
    throw new AppError("Invalid form upload.")
  }
}
