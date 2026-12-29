import { test, expect, type Page, type APIRequestContext } from "@playwright/test"
import { readFileSync } from "node:fs"
import { randomUUID } from "node:crypto"
import sharp from "sharp"
import { addDays, manilaDay } from "../../src/lib/utils"
const qaEmail = "qa@example.test"
const headers = (baseURL?: string) => ({ Origin: baseURL! })
async function login(page: Page) {
  await page.goto("/admin", { waitUntil: "domcontentloaded" })
  await page.locator("[name=email]").fill(qaEmail)
  await page.locator("[name=password]").fill(process.env.E2E_DEMO_PASSWORD!)
  await page.getByRole("button", { name: "Sign in" }).click()
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible()
}
async function go(page: Page, path: string) {
  await page.goto("/admin/" + path, { waitUntil: "domcontentloaded" })
  await expect(page.locator(".workspace")).toHaveAttribute("aria-busy", "false")
  await expect(page.locator("#workspace h1")).toBeVisible()
}
const fill = (page: Page, field: string, value: string) =>
  page.locator('form.editor [name="' + field + '"]').fill(value)
async function done(page: Page, button = "Save changes") {
  await page.getByRole("dialog").getByRole("button", { name: button, exact: true }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(page.locator(".busy-indicator")).toHaveCount(0)
}
async function submit(
  request: APIRequestContext,
  baseURL: string | undefined,
  fields: Record<string, unknown>,
  status = 201,
) {
  const r = await request.post("/api/requests", {
    headers: headers(baseURL),
    data: {
      action: "contact",
      name: "Private Lead",
      phone: "+639111111111",
      email: "private@example.test",
      consent: true,
      message: "Please contact me this week.",
      ...fields,
    },
  })
  expect(r.status()).toBe(status)
  return r.json()
}
test.beforeEach(async ({ page }) => {
  await page.route("https://tile.openstreetmap.org/**", (route) => route.abort())
})
test("private workspace rejects anonymous access and wrong-origin changes", async ({
  page,
  request,
  baseURL,
}) => {
  const res = await request.get("/admin/clients")
  expect(res.url()).toContain("/admin/login")
  expect(res.headers()["x-robots-tag"]).toContain("noindex")
  expect(res.headers()["cache-control"]).toContain("no-store")
  expect(await res.text()).not.toContain("client1@example.com")
  const action = { action: "delete", table: "clients" }
  expect((await request.post("/api/admin", { headers: headers(baseURL), data: action })).status()).toBe(401)
  expect((await request.post("/api/admin/upload", { headers: headers(baseURL) })).status()).toBe(401)
  expect(
    (
      await request.post("/api/auth", {
        headers: headers(baseURL),
        data: { email: qaEmail, password: "incorrect-" + Date.now() },
      })
    ).status(),
  ).toBe(401)
  await login(page)
  await page.getByLabel("Collapse sidebar").click()
  await expect(page.locator(".workspace")).toHaveClass(/collapsed/)
  await page.getByLabel("Expand sidebar").click()
  expect(
    (
      await page.request.post("/api/admin", {
        headers: { Origin: "https://unrelated.invalid" },
        data: action,
      })
    ).status(),
  ).toBe(403)
  await page.getByLabel("Sign out", { exact: true }).click()
  await expect(page).toHaveURL(/admin\/login/)
  expect((await page.context().cookies()).some((c) => c.name === "broker_local")).toBe(false)
  expect((await page.request.post("/api/admin", { headers: headers(baseURL), data: action })).status()).toBe(
    401,
  )
})

test("listing creation, uploads, publication, private fields, duplicate, archive and delete", async ({
  page,
  request,
  baseURL,
}) => {
  await login(page)
  await go(page, "properties")
  await page.getByRole("button", { name: "Add property" }).click()
  await fill(page, "title", "Cypress Garden House")
  await fill(page, "reference", "CYP-001")
  await fill(page, "description", "Three bedrooms and a private garden overlooking a quiet road.")
  await fill(page, "price", "8250000")
  await fill(page, "bedrooms", "3")
  await fill(page, "province", "Laguna")
  await fill(page, "city", "Santa Rosa")
  await fill(page, "barangay", "Santo Domingo")
  await page.getByRole("button", { name: "Choose pin on map" }).click()
  await expect(page.locator(".editable-pin")).toBeVisible()
  const oldLat = await page.locator("[name=latitude]").inputValue()
  await page.getByRole("region", { name: "Choose a location" }).click({ position: { x: 85, y: 185 } })
  await expect(page.locator("[name=latitude]")).not.toHaveValue(oldLat)
  await page.getByRole("button", { name: "Close map" }).click()
  await fill(page, "owner_name", "CONFIDENTIAL OWNER")
  await fill(page, "agreement", "CONFIDENTIAL SPLIT")
  await fill(page, "notes", "PRIVATE NOTE HERE")
  await page.locator("select[name=status]").selectOption("Available")
  await page
    .getByLabel("Upload Property photos")
    .setInputFiles(["public/images/10647324.webp", "public/images/40808026.webp"])
  await expect(page.locator(".sort-item")).toHaveCount(2)
  await page.getByRole("button", { name: "Set cover" }).click()
  const url = await page.locator(".sort-image img").first().getAttribute("src")
  expect(url).toContain("/api/media/")
  expect((await request.get(url!)).status()).toBe(404)
  await page.getByLabel("Upload Floor plans").setInputFiles("public/images/6315798.webp")
  await expect(page.locator(".sort-item")).toHaveCount(3)
  // Exercise canvas conversion as well as the small WebP path. A bad image
  // in a batch must leave the successfully stored file available for editing.
  const jpeg = await sharp("public/images/6315798.webp").resize(2500).jpeg().toBuffer()
  await page.getByLabel("Upload Floor plans").setInputFiles([
    { name: "large.jpg", mimeType: "image/jpeg", buffer: jpeg },
    { name: "invalid.jpg", mimeType: "image/jpeg", buffer: Buffer.from("invalid image") },
  ])
  await expect(page.locator(".toast")).toContainText("invalid.jpg")
  await expect(page.locator(".sort-item")).toHaveCount(4)
  await done(page, "Create listing")
  const row = page.locator("tbody tr").filter({ hasText: "CYP-001" })
  await page.getByLabel("Search properties").fill("CYP-001")
  await expect(row).toHaveCount(1)
  const brochure = (await row.getByTitle("Make brochure").getAttribute("href"))!.split("=")[1]
  expect((await request.get("/api/brochures/" + brochure)).status()).toBe(404)
  expect((await request.get("/api/brochures/" + brochure + "?preview=1")).status()).toBe(401)
  const publish = row.getByTitle("Publish", { exact: true })
  await publish.click()
  await page.getByRole("dialog").getByRole("button", { name: "Publish", exact: true }).click()
  await expect(row.getByTitle("Unpublish")).toBeVisible()
  expect((await request.get(url!)).status()).toBe(200)
  const thumbUrl = url!.split("?")[0] + "?w=96"
  const thumb = await request.get(thumbUrl)
  expect((await sharp(await thumb.body()).metadata()).width).toBe(96)
  const conditional = { headers: { "If-None-Match": thumb.headers().etag } }
  expect((await request.get(thumbUrl, conditional)).status()).toBe(304)
  const link = (await row.getByTitle("View property").getAttribute("href"))!
  const html = await (await request.get(link)).text()
  expect(html).toContain("Cypress Garden House")
  expect(html).toContain("Floor plans")
  for (const value of ["CONFIDENTIAL OWNER", "CONFIDENTIAL SPLIT", "PRIVATE NOTE HERE", "owner_contact"])
    expect(html).not.toContain(value)
  const pdf = await request.get("/api/brochures/" + brochure)
  expect(pdf.headers()["content-type"]).toBe("application/pdf")
  await row.getByTitle("Edit property").click()
  await expect(page.locator("[name=agreement]")).toHaveValue("CONFIDENTIAL SPLIT")
  await fill(page, "price", "8900000")
  await done(page)
  await expect(row).toContainText("8,900,000")
  await row.getByTitle("Toggle featured").click()
  await expect(row.getByTitle("Toggle featured")).toHaveAttribute("aria-pressed", "true")
  await row.getByTitle("Duplicate listing").click()
  await page.getByLabel("Search properties").fill("(copy)")
  await expect(page.locator("tbody tr")).toContainText("Draft")
  await page.getByTitle("Delete property").click()
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click()
  await expect(page.locator("tbody tr")).toHaveCount(0)
  await page.getByLabel("Search properties").fill("CYP-001")
  await row.getByTitle("Archive").click()
  await page.getByRole("dialog").getByRole("button", { name: "Archive", exact: true }).click()
  await expect(row).toContainText("Archived")
  expect((await request.get(thumbUrl, conditional)).status()).toBe(404)
  expect((await request.get(url!)).status()).toBe(404)
  expect((await request.get("/api/brochures/" + brochure)).status()).toBe(404)
  const invalid = await page.request.post("/api/admin/upload", {
    headers: headers(baseURL),
    multipart: {
      file: { name: "not-a-photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from("text only") },
    },
  })
  expect(invalid.status()).toBe(400)
})

test("public inquiry reaches CRM, can be edited, moved across pipeline and exported", async ({
  page,
  request,
  baseURL,
}) => {
  const key = { submission_key: randomUUID() }
  const { reference } = await submit(request, baseURL, key)
  const repeat = await submit(request, baseURL, key, 200)
  expect(repeat.duplicate).toBe(true)
  expect(repeat.reference).toBe(reference)
  await login(page)
  await go(page, "leads")
  await page.getByLabel("Search leads").fill(reference)
  await expect(page.locator("tbody tr")).toHaveCount(1)
  await page.getByRole("button", { name: "Private Lead", exact: true }).click()
  await expect(page.getByRole("dialog")).toContainText("Please contact me this week.")
  await expect(page.getByRole("dialog")).toContainText(reference)
  await fill(page, "notes", "Call on Friday")
  await page.locator("[name=stage]").selectOption("Interested")
  await done(page)
  await expect(page.locator("table tr").filter({ hasText: "Private Lead" })).toContainText("Interested")
  const download = page.waitForEvent("download")
  await page.getByRole("button", { name: "Export CSV" }).click()
  const leadsFile = await download
  expect(leadsFile.suggestedFilename()).toBe("leads.csv")
  expect(readFileSync(await leadsFile.path(), "utf8")).toContain(reference)
  await go(page, "pipeline")
  await page.getByLabel("Search leads").fill("Private Lead")
  const card = page.locator(".pipeline-card").filter({ hasText: "Private Lead" })
  const target = page
    .locator(".stage-column")
    .filter({ has: page.getByRole("heading", { name: /Contacted/ }) })
  await card.dragTo(target)
  await expect(target).toContainText("Private Lead")
  await card.getByRole("combobox").selectOption("Reserved")
  await expect(
    page
      .locator(".stage-column")
      .filter({ has: page.getByRole("heading", { name: /Reserved/ }) })
      .locator(".pipeline-card"),
  ).toHaveCount(1)
  await go(page, "clients")
  await page.getByRole("button", { name: "Private Lead", exact: true }).click()
  await expect(page.getByRole("dialog")).toContainText("Please contact me this week.")
  await fill(page, "budget", "9500000")
  await fill(page, "follow_up", manilaDay())
  await done(page)
  await expect(page.locator("tr").filter({ hasText: "Private Lead" })).toContainText("9,500,000")
})
test("appointment review, reschedule, cancellation and blocked days", async ({ page, request, baseURL }) => {
  await login(page)
  const today = manilaDay()
  let day = addDays(today, 24)
  if (new Date(day + "T12:00Z").getUTCDay() === 0) day = addDays(day, 1)
  await submit(request, baseURL, {
    action: "booking",
    name: "Calendar QA",
    email: "calendar@example.test",
    booking: { day, slot: "12:00", kind: "Online consultation" },
  })
  await go(page, "appointments")
  await page.getByLabel("Search appointments").fill("Calendar QA")
  const row = page.locator("tbody tr").filter({ hasText: "Calendar QA" })
  await row.getByTitle("Approve request").click()
  await expect(row).toContainText("Approved")
  await row.getByTitle("Edit or reschedule").click()
  await page.locator("form.editor select[name=slot]").selectOption("14:00")
  await done(page, "Save appointment")
  await expect(row).toContainText("2:00 PM")
  await row.getByTitle("Cancel booking").click()
  await page.getByRole("dialog").getByRole("button", { name: "Cancel booking" }).click()
  await expect(row).toContainText("Cancelled")
  await page.getByRole("button", { name: "Availability", exact: true }).click()
  await page.getByLabel("Unavailable date").fill(day)
  await page.getByRole("button", { name: "Block date" }).click()
  await done(page, "Save availability")
  const availability = await (await request.get("/api/availability")).json()
  expect(availability.hours.blocked).toContain(day)
  expect(availability.taken.some((v: { day: string }) => v.day === day)).toBe(false)
})
test("record a transaction, verify actual split, export reports, mark a task done", async ({ page }) => {
  await login(page)
  await go(page, "commissions")
  await page.getByRole("button", { name: "Add sale" }).click()
  await fill(page, "property_label", "QA condo")
  await fill(page, "name", "Commission Test")
  await fill(page, "price", "8000000")
  await fill(page, "rate", "4")
  await fill(page, "split", "25")
  await fill(page, "expenses", "4500")
  await expect(page.locator(".commission-summary")).toContainText("235,500.00")
  await done(page, "Save transaction")
  await expect(page.locator("tbody")).toContainText("235,500.00")
  const download = page.waitForEvent("download")
  await page.getByRole("button", { name: "Report", exact: true }).click()
  expect((await download).suggestedFilename()).toMatch(/^sales-/)
  await go(page, "tasks")
  await page.getByRole("button", { name: "Add task" }).click()
  await fill(page, "title", "Collect keys")
  await fill(page, "due", addDays(manilaDay(), -1))
  await done(page)
  const row = page.locator("tr").filter({ hasText: "Collect keys" })
  await expect(row).toContainText("Overdue")
  await page.getByLabel("Complete Collect keys").check()
  await expect(row).toContainText("Completed")
  await page.getByRole("button", { name: "Calendar", exact: true }).click()
  await expect(page.locator(".cal-grid")).toBeVisible()
})
test("CMS updates homepage, contact information and reviews with preview", async ({ page, request }) => {
  await login(page)
  await go(page, "settings")
  await page.locator("[name=broker]").fill("Test Broker Name")
  await page.getByRole("button", { name: "Contacts", exact: true }).click()
  await page.locator("[name=email]").fill("hello@example.test")
  await page.getByRole("button", { name: "Save website changes" }).click()
  await expect(page.getByRole("status")).toContainText("Website settings saved")
  await go(page, "content")
  await page.locator("[name=headline]").fill("Find your own space")
  await page.getByRole("button", { name: "Preview", exact: true }).click()
  await expect(page.getByRole("dialog").locator("h1")).toHaveText("Find your own space")
  expect(await (await request.get("/")).text()).not.toContain("Find your own space")
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Save website changes" }).click()
  await expect(page.locator(".toast")).toContainText("Website settings saved")
  const html = await (await request.get("/")).text()
  expect(html).toContain("Find your own space")
  expect(html).toContain("Test Broker Name")
  expect(html).toContain("hello@example.test")
  await go(page, "testimonials")
  await page.getByRole("button", { name: "Add testimonial" }).click()
  await fill(page, "name", "QA Client")
  await fill(page, "quote", "Excellent service during our move.")
  await page.locator("form.editor [name=published]").check()
  await done(page)
  expect(await (await request.get("/about")).text()).toContain("Excellent service during our move.")
})
