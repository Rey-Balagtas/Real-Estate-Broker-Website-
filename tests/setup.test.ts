import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { createDemoUser, verifyDemo } from "../src/lib/server/local-user"
import { emailEnabled, isLocal, origin } from "../src/lib/server/env"
import { defaults, exampleContent, clearExamples, newSite, allowIndexing } from "../src/lib/settings"

test("Local account generation stores a hash, rotates, and stays disabled on hosted deployments", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "broker-setup-"))
  const before = { ...process.env }
  try {
    process.env.BROKER_DATA_DIR = dir
    process.env.BROKER_MODE = "demo"
    delete process.env.VERCEL
    delete process.env.AWS_LAMBDA_FUNCTION_NAME
    delete process.env.DEMO_ADMIN_PASSWORD
    const first = createDemoUser()
    assert.ok(verifyDemo(first.email, first.password))
    assert.ok(!fs.readFileSync(path.join(dir, "admin.json"), "utf8").includes(first.password))
    const other = createDemoUser()
    assert.ok(!verifyDemo(first.email, first.password))
    assert.ok(verifyDemo(other.email, other.password))
    assert.equal(emailEnabled(), false)
    process.env.VERCEL = "1"
    assert.throws(isLocal, /Configure Supabase/)
    process.env.BROKER_MODE = "supabase"
    assert.equal(verifyDemo(other.email, other.password), false)
    assert.throws(createDemoUser, /disabled/)
    process.env.SITE_URL = "http://example.test"
    assert.throws(origin, /HTTPS/)
  } finally {
    process.env = before
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test("Demo cleanup removes fictional text, retains custom content, and keeps unfinished pages out of search", () => {
  const cleanup = clearExamples(exampleContent)
  assert.deepEqual(cleanup, defaults)
  const partial = clearExamples({
    ...exampleContent,
    locations: [{ ...exampleContent.locations[0], name: "Laguna" }],
  })
  assert.deepEqual(partial.locations, [{ name: "Laguna", image: "" }])
  const site = newSite(false)
  assert.ok(!allowIndexing(site))
  Object.assign(site.content, {
    business: "Test Agency",
    broker: "QA Broker",
    phone: "+639001111111",
    license: "QA-123",
    privacy: "Approved copy",
    terms: "Reviewed copy",
  })
  assert.ok(allowIndexing(site))
  assert.ok(!allowIndexing({ ...site, demo: true }))
})
