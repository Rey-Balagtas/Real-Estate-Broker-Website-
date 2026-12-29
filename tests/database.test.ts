import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import os from "node:os"
import { PGlite } from "@electric-sql/pglite"
import { PGLiteSocketServer } from "@electric-sql/pglite-socket"
import postgres from "postgres"
import { closeDatabase, read, transact, pgDatabase } from "../src/lib/server/database"
import { insert, update, type Database } from "../src/lib/server/sql"
import { clearSamples, getSite, sampleCount } from "../src/lib/server/site"
import { loadInsights, reminders } from "../src/lib/server/insights"
import { receiveOnce } from "../src/lib/server/requests"
import { requestSchema } from "../src/lib/validation"
import { seedDemo } from "../src/lib/server/seed"
import { adminProperties, publicProperties } from "../src/lib/server/properties"
import { newSite, allowIndexing } from "../src/lib/settings"
import type { Appointment, Client } from "../src/lib/domain"

async function exercise(db: Database) {
  const counts = {
    properties: 20,
    clients: 15,
    inquiries: 25,
    appointments: 10,
    commissions: 8,
    tasks: 10,
    testimonials: 6,
    property_images: 60,
  }
  for (const [name, count] of Object.entries(counts)) {
    const [row] = await db.query<{ total: number }>("select count(*) as total from " + name)
    assert.equal(Number(row.total), count, name)
  }
  const sample = await loadInsights(db, {}, true, true)
  assert.ok(sample.report.visitors > 0)
  assert.equal(sample.dashboard?.counts.total, 20)
  assert.equal(sample.summary.inquiries, 25)
  assert.ok(sample.summary.sales > 0)
  const business = await loadInsights(db, {}, false, true)
  assert.equal(business.dashboard?.counts.total, 0)
  assert.equal(business.report.visitors, 0)
  assert.equal(business.summary.sales, 0)
  const alerts = await reminders(db)
  assert.ok(alerts.some((a) => a.area === "tasks" && a.demo))
  assert.ok(alerts.some((a) => a.area === "clients" && a.demo))
  const properties = await publicProperties(db)
  assert.equal(properties.length, 20)
  assert.equal(new Set(properties.flatMap((p) => p.images)).size, 60)
  assert(!JSON.stringify(properties).includes("owner_contact"))
  for (const p of properties) {
    assert.equal(p.images.length, 3)
    assert.equal(p.demo, true)
    assert(p.images.every((img) => fs.existsSync(path.join(process.cwd(), "public", img))))
  }
  const [p] = await adminProperties(db)
  assert(p.agreement.includes("Private"))
  await update(db, "properties", p.id, { published: false })
  assert.equal((await publicProperties(db, { id: p.id })).length, 0)
  const [appointment] = await db.query<Appointment>("select * from appointments limit 1")
  const [client] = await db.query<Client>("select * from clients limit 1")
  await insert(db, "clients", { ...client, id: "real-client", demo: false })
  await insert(db, "appointments", {
    ...appointment,
    id: "real-booking",
    client_id: "real-client",
    demo: false,
    status: "Cancelled",
  })
  const site = await getSite(db)
  const photo = "/api/media/" + crypto.randomUUID()
  const customLocation = { name: "Santa Rosa", image: photo }
  await update(db, "website_settings", "site", {
    content: {
      ...site.content,
      business: "Independent broker",
      hero: [...site.content.hero, photo],
      locations: [...site.content.locations, customLocation],
    },
  })
  assert((await clearSamples(db)) > 0)
  assert.equal(await sampleCount(db), 0)
  assert.equal((await getSite(db)).demo, false)
  assert.equal((await getSite(db)).content.business, "Independent broker")
  const cleaned = await getSite(db)
  assert.equal(cleaned.content.portrait, "")
  assert.deepEqual(cleaned.content.hero, [photo])
  assert.deepEqual(cleaned.content.locations, [customLocation])
  assert.equal(allowIndexing(cleaned), false)
  const actual = await db.query<Appointment>("select * from appointments")
  assert.equal(actual.length, 1)
  assert.equal(actual[0].property_id, null)
  assert.equal(actual[0].client_id, "real-client")
  assert.equal(actual[0].property_label, appointment.property_label)
  assert.equal((await db.query("select * from property_private")).length, 0)
  const data = requestSchema.parse({
    action: "contact",
    consent: true,
    name: "Retry Test",
    phone: "+639100000001",
    email: "retry@example.test",
    message: "Contact me about this property.",
  })
  const first = await receiveOnce(db, data, [], "repeat-form")
  const again = await receiveOnce(db, data, [], "repeat-form")
  assert.ok(!first.duplicate && again.duplicate)
  assert.equal(first.details.id, again.previous.id)
  assert.equal((await db.query("select id from inquiries")).length, 1)
  assert.equal((await db.query("select id from leads")).length, 1)
}
test("Local demo uses relational constraints and preserves real rows at cleanup", async () => {
  process.env.BROKER_MODE = "demo"
  process.env.BROKER_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "broker-test-"))
  try {
    await transact(exercise)
    await closeDatabase()
    await read(async (db) => {
      assert.equal(await sampleCount(db), 0)
      assert.equal((await getSite(db)).demo, false)
      assert.equal((await db.query("select id from inquiries")).length, 1)
      assert.equal((await publicProperties(db)).length, 0)
    })
  } finally {
    await closeDatabase()
    fs.rmSync(process.env.BROKER_DATA_DIR, { recursive: true, force: true })
  }
})
test("Supabase migration runs on PostgreSQL, denies browser roles and supports the complete seed", async () => {
  const pg = new PGlite()
  try {
    await pg.exec(`create role anon; create role authenticated; create schema storage;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text);alter table storage.objects enable row level security;`)
    const migration = fs.readFileSync("supabase/migrations/001_broker.sql", "utf8")
    await pg.exec(migration)
    await pg.exec(migration)
    assert.equal(
      (await pg.query("select * from pg_tables where schemaname='public' and not rowsecurity")).rows.length,
      0,
    )
    assert.equal((await pg.query("select * from storage.buckets where public")).rows.length, 0)
    await pg.exec("set role anon")
    await assert.rejects(pg.query("select * from properties"), /permission denied/i)
    await pg.exec("reset role")
    const server = new PGLiteSocketServer({ db: pg, host: "127.0.0.1", port: 0 })
    await server.start()
    const client = postgres("postgres://postgres@" + server.getServerConn() + "/postgres", {
      max: 1,
      prepare: false,
      ssl: false,
      onnotice: () => {},
    })
    try {
      await client.begin(async (tx) => {
        const db = pgDatabase(tx)
        await insert(db, "website_settings", { id: "site", ...newSite(true) })
        await seedDemo(db)
        await exercise(db)
      })
    } finally {
      await client.end()
      await server.stop()
    }
  } finally {
    await pg.close()
  }
})
