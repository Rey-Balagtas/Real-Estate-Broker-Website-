import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { closeDatabase, read, transact } from "../src/lib/server/database"
import { getSite } from "../src/lib/server/site"
import { publicProperties } from "../src/lib/server/properties"
import { requestSchema } from "../src/lib/validation"
import { receive, receiveOnce } from "../src/lib/server/requests"
import { addDays, manilaDay, slotsFor } from "../src/lib/utils"

test("Concurrent viewing requests are atomic and seller leads never publish", async () => {
  process.env.BROKER_MODE = "demo"
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "broker-requests-"))
  process.env.BROKER_DATA_DIR = dir
  try {
    const [p] = await read((db) => publicProperties(db))
    const site = await read((db) => getSite(db))
    let day = addDays(manilaDay(), 42)
    while (!slotsFor(day, site.hours, []).length) day = addDays(day, 1)
    const contact = { name: "Test Client", email: "test@example.com", phone: "+630000000000", consent: true }
    const request = requestSchema.parse({
      ...contact,
      action: "booking",
      property_id: p.id,
      booking: { kind: "In-person viewing", day, slot: "10:00" },
    })
    const settled = await Promise.allSettled([
      transact((db) => receive(db, request)),
      transact((db) => receive(db, request)),
    ])
    assert.equal(settled.filter((v) => v.status === "fulfilled").length, 1)
    const [lead] = await read((db) => db.query("select * from leads where not demo"))
    assert.equal(lead.property_label, p.title + " (" + p.reference + ")")
    assert.equal((await read((db) => db.query("select * from inquiries where not demo"))).length, 1)
    assert.equal((await read((db) => db.query("select * from clients where not demo"))).length, 1)
    await transact((db) =>
      receive(
        db,
        requestSchema.parse({
          ...contact,
          action: "seller",
          seller: {
            type: p.type,
            location: p.city,
            lot_area: 10,
            floor_area: 10,
            expected_price: 1000000,
            description: "Test property description",
            contact_method: "Email",
          },
        }),
      ),
    )
    // A failed booking rolls back its request key. Once the occupied slot
    // is released the client can submit the same form and safely retry it.
    const hash = crypto.randomUUID()
    const submit = () => transact((db) => receiveOnce(db, request, [], hash))
    await assert.rejects(submit(), /no longer available/)
    assert.deepEqual(await read((db) => db.query("select * from submission_receipts")), [])
    await transact((db) => db.query("update appointments set status='Cancelled' where not demo"))
    const [created, duplicate] = await Promise.all([submit(), submit()])
    assert.ok(!created.duplicate && duplicate.duplicate)
    assert.equal(created.details.id, duplicate.previous.id)
    assert.equal(duplicate.previous.property_label, lead.property_label)
    await closeDatabase()
    assert.equal((await read((db) => db.query("select * from clients where not demo"))).length, 1)
    assert.equal(
      (await read((db) => db.query("select * from appointments where status='Requested' and not demo")))
        .length,
      1,
    )
    assert.equal((await read((db) => publicProperties(db))).length, 20)
    assert.equal(
      (await read((db) => db.query("select * from seller_submissions where status='Pending'"))).length,
      1,
    )
    assert.throws(() => requestSchema.parse({ ...request, company_website: "bot" }))
    assert.throws(() => requestSchema.parse({ ...request, consent: false }))
  } finally {
    await closeDatabase()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
