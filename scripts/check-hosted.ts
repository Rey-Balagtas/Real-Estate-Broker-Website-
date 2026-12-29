import { z } from "zod"
import { read, closeDatabase } from "../src/lib/server/database"
import { origin, isLocal, emailEnabled, required } from "../src/lib/server/env"
import { getSite, sampleCount } from "../src/lib/server/site"
import { supabase } from "../src/lib/server/supabase"
import { readiness } from "../src/lib/settings"

const tables = [
  "website_settings",
  "properties",
  "property_images",
  "property_private",
  "leads",
  "clients",
  "inquiries",
  "submission_receipts",
  "seller_submissions",
  "appointments",
  "commissions",
  "tasks",
  "testimonials",
  "analytics",
  "activity",
  "uploads",
  "rate_limits",
  "admin_sessions",
]
let step = "environment"
function ensure(condition: unknown, message: string): asserts condition {
  if (!condition) throw new SetupError(message)
}
class SetupError extends Error {}

async function run() {
  ensure(!isLocal(), "Set BROKER_MODE=supabase to check a hosted installation.")
  const base = origin()
  ensure(required("SITE_URL").replace(/\/$/, "") === base, "Use a canonical HTTPS origin for SITE_URL.")
  const project = new URL(required("SUPABASE_URL"))
  ensure(project.protocol === "https:", "Use an HTTPS Supabase project URL.")
  const id = required("SUPABASE_ADMIN_ID")
  ensure(z.uuid().safeParse(id).success, "SUPABASE_ADMIN_ID should be the confirmed account UUID.")
  for (const key of ["DATABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"]) required(key)
  console.log("Hosted environment configured for", base)

  step = "PostgreSQL and the migration"
  await read(async (db) => {
    const rows = await db.query<{ name: string; protected: boolean; granted: boolean }>(
      `select c.relname as name,c.relrowsecurity as protected,
   (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') or
    has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE')) as granted
   from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relkind='r'`,
    )
    for (const table of tables) {
      const row = rows.find((r) => r.name === table)
      ensure(
        row?.protected && !row.granted,
        "Check the migration, row security and role grants on " + table + ".",
      )
    }
    console.log("PostgreSQL connected. All application tables have RLS with browser access revoked.")
    const site = await getSite(db)
    const sample = await sampleCount(db)
    console.log("Sample records remaining", sample)
    for (const item of readiness(site)) if (!item.done) console.log("Before launch —", item.title)
  })
  const service = supabase(true)
  step = "Supabase Auth"
  const { data, error } = await service.auth.admin.getUserById(id)
  ensure(
    !error && data?.user?.email_confirmed_at,
    "Confirm the broker account and check its ID and the server key.",
  )
  console.log("Confirmed broker account found.")
  step = "private storage buckets"
  for (const name of ["broker-media", "seller-photos"]) {
    const result = await service.storage.getBucket(name)
    ensure(!result.error && result.data?.public === false, "Check the private bucket " + name + ".")
  }
  console.log("Both private storage buckets are available.")
  console.log(emailEnabled() ? "Resend settings are present. No email was sent." : "Email alerts are off.")
  console.log("Read-only checks complete. Test sign-in and file uploads on the deployed site.")
}
run()
  .catch((error) => {
    const safeMessage =
      error instanceof SetupError ||
      (error instanceof Error && error.message.startsWith("Missing server configuration:"))
        ? error.message
        : "Check your credentials, TLS certificate and connection settings."
    console.error("Unable to verify " + step + ". " + safeMessage)
    process.exitCode = 1
  })
  .finally(closeDatabase)
