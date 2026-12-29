import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { dataDir, isLocal } from "./env"
const accountFile = () => path.join(dataDir(), "admin.json")
export const demoEmail = () => process.env.DEMO_ADMIN_EMAIL?.toLowerCase() || "broker@example.test"
export function createDemoUser() {
  if (!isLocal()) throw Error("Demo accounts are disabled in Supabase mode.")
  if (process.env.DEMO_ADMIN_PASSWORD)
    throw Error("Remove DEMO_ADMIN_PASSWORD from your local environment before using generated credentials.")
  const password = randomBytes(20).toString("base64url")
  const salt = randomBytes(24).toString("hex")
  const digest = scryptSync(password, salt, 64).toString("hex")
  fs.mkdirSync(dataDir(), { recursive: true, mode: 0o700 })
  fs.writeFileSync(accountFile(), JSON.stringify({ salt, digest }), { mode: 0o600 })
  return { email: demoEmail(), password }
}
export function verifyDemo(email: string, password: string) {
  if (!isLocal()) return false
  const configured = process.env.DEMO_ADMIN_PASSWORD
  if (configured && configured.length >= 14) {
    const compare = (input: string) => scryptSync(input, "local-env:" + demoEmail(), 64)
    return timingSafeEqual(compare(password), compare(configured)) && email === demoEmail()
  }
  if (!fs.existsSync(accountFile())) return false
  const data = JSON.parse(fs.readFileSync(accountFile(), "utf8"))
  return (
    timingSafeEqual(scryptSync(password, data.salt, 64), Buffer.from(data.digest, "hex")) &&
    email === demoEmail()
  )
}
