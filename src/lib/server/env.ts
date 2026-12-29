import path from "node:path"

export function isLocal() {
  const mode = process.env.BROKER_MODE
  if (mode === "supabase") return false
  if (mode && mode !== "demo") throw Error("BROKER_MODE must be demo or supabase")
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME)
    throw Error("Configure Supabase before deploying. The local demo requires a persistent disk.")
  if (!mode && (process.env.DATABASE_URL || process.env.SUPABASE_URL))
    throw Error("Set BROKER_MODE explicitly to use configured services.")
  return true
}
export function required(key: string) {
  const v = process.env[key]?.trim()
  if (!v) throw Error("Missing server configuration: " + key)
  return v
}
export function dataDir() {
  return path.resolve(/* turbopackIgnore: true */ process.env.BROKER_DATA_DIR || ".data")
}
export function origin() {
  const url =
    process.env.SITE_URL ||
    (isLocal() ? "http://localhost:" + (process.env.PORT || 3000) : required("SITE_URL"))
  const parsed = new URL(url)
  if (!isLocal() && parsed.protocol !== "https:") throw Error("SITE_URL must use HTTPS")
  return parsed.origin
}
export function emailEnabled() {
  return (
    !isLocal() && Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM && process.env.NOTIFY_EMAIL)
  )
}
