import { test, expect, type Page } from "@playwright/test"
import { AxeBuilder } from "@axe-core/playwright"
import { readFileSync } from "node:fs"
import { randomUUID } from "node:crypto"
import { manilaDay } from "../../src/lib/utils"

const property = "/properties/the-palm-house-alabang-ar-1001"
async function login(page: Page, origin: string) {
  const res = await page.request.post("/api/auth", {
    headers: { origin },
    data: { email: "qa@example.test", password: process.env.E2E_DEMO_PASSWORD },
  })
  expect(res.status()).toBe(200)
}
async function visit(page: Page, path: string) {
  await page.goto(path, { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("main")).toBeVisible()
  if (path.startsWith("/admin") && path !== "/admin/login")
    await expect(page.locator(".workspace")).toHaveAttribute("aria-busy", "false")
}
test.beforeEach(async ({ page }) => {
  await page.route("https://tile.openstreetmap.org/**", (r) => r.abort())
  await page.route("https://api.maptiler.com/**", (r) => r.abort())
})
test("public and workspace landmarks, accessible names, contrast and mobile layout", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(180000)
  const paths = [
    "/",
    "/properties",
    property,
    "/favorites",
    "/compare",
    "/book",
    "/about",
    "/contact",
    "/buy",
    "/sell",
    "/mortgage-calculator",
    "/match",
    "/terms",
    "/privacy",
    "/admin/login",
    "/admin",
    ...[
      "analytics",
      "properties",
      "leads",
      "clients",
      "pipeline",
      "appointments",
      "tasks",
      "commissions",
      "brochures",
      "testimonials",
      "settings",
      "content",
    ].map((section) => "/admin/" + section),
  ]
  for (const route of paths) {
    await test.step(route, async () => {
      if (route === "/admin") await login(page, baseURL!)
      await page.setViewportSize({ width: 1380, height: 880 })
      await visit(page, route)
      await page.evaluate(() => document.fonts.ready)
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze()
      expect
        .soft(
          violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary])]),
          route,
        )
        .toEqual([])
      for (const width of [1440, 1280, 1100, 1024, 820, 768, 640, 430, 390, 360, 320]) {
        await page.setViewportSize({ width, height: 850 })
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        expect.soft(overflow, route + " at " + width + "px").toBeLessThanOrEqual(1)
      }
    })
  }
})
test("mobile navigation, records, reminder links and dashboard sign-out", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await visit(page, "/")
  await page.getByLabel("Open navigation").click()
  await page.getByRole("dialog").getByRole("link", { name: "Properties", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Explore Properties" })).toBeVisible()
  await page.getByRole("link", { name: "View Details", exact: true }).first().click()
  await page.locator(".description").scrollIntoViewIfNeeded()
  await expect(page.locator(".listing-shortcuts")).toBeInViewport()
  await page.getByRole("button", { name: "Inquire", exact: true }).click()
  await expect(page.getByRole("dialog")).toContainText("AR-1001")
  await page.keyboard.press("Escape")
  await login(page, baseURL!)
  await visit(page, "/admin")
  await page.getByLabel("Open workspace menu").click()
  await page
    .getByRole("navigation", { name: "Broker mobile menu" })
    .getByRole("link", { name: "Properties" })
    .click()
  await expect(page.getByRole("heading", { name: "Properties", exact: true })).toBeVisible()
  await page.getByLabel("Sort records by").selectOption({ label: "Price" })
  await expect(page.locator("tbody tr").first()).toContainText("28,500")
  await page.locator("tbody tr").first().getByTitle("Edit property").click()
  await expect(page.getByRole("dialog")).toContainText("Private broker information")
  await page.getByRole("button", { name: "Cancel", exact: true }).click()
  await page.getByRole("button", { name: /Notifications,/ }).click()
  await page.getByRole("dialog").locator('a[href*="/admin/tasks?open="]').first().click()
  await expect(page.getByRole("dialog", { name: "Edit task" })).toBeVisible()
  await page.getByRole("button", { name: "Cancel", exact: true }).click()
  await page.getByLabel("Open workspace menu").click()
  await page.getByRole("button", { name: "Sign out" }).click()
  await expect(page).toHaveURL(/admin\/login/)
})

test("seller photos stay private after review, analytics report real events and cleanup keeps business data", async ({
  page,
  baseURL,
  request,
}) => {
  const headers = { origin: baseURL! }
  const visitor = randomUUID()
  const payload = {
    action: "seller",
    name: "Owner Review",
    email: "seller@example.test",
    phone: "+639124444445",
    visitor,
    consent: true,
    seller: {
      type: "Condominium",
      location: "Makati",
      lot_area: 0,
      floor_area: 50,
      expected_price: 6800000,
      description: "Private owner description for the broker only.",
      contact_method: "Email",
    },
  }
  const tracked = await request.post("/api/track", { headers, data: { visitor, path: property } })
  expect(tracked.ok()).toBeTruthy()
  const submission = await request.post("/api/requests", {
    headers,
    multipart: {
      payload: JSON.stringify(payload),
      photos: {
        name: "property.webp",
        mimeType: "image/webp",
        buffer: readFileSync("public/images/10647324.webp"),
      },
    },
  })
  expect(submission.status()).toBe(201)
  await login(page, baseURL!)
  await visit(page, "/admin/leads")
  await page.getByRole("button", { name: /Seller submissions/ }).click()
  await page.getByRole("button", { name: "Owner Review" }).click()
  const link = await page.locator(".submission-images a").getAttribute("href")
  expect((await request.get(link!)).status()).toBe(404)
  expect((await page.request.get(link!)).headers()["content-type"]).toBe("image/webp")
  await page.getByLabel("Review status").selectOption("Accepted")
  await expect(page.locator(".private-submission .status-tag")).toHaveText("Accepted")
  expect(await (await request.get("/properties")).text()).not.toContain(payload.seller.description)
  await visit(page, "/admin/analytics")
  await page.getByRole("button", { name: "Business", exact: true }).click()
  await expect(page.getByText("Sample records are excluded.")).toBeVisible()
  await page.locator("input[name=from]").fill(manilaDay())
  await page.getByRole("button", { name: "Apply dates" }).click()
  await expect(page).toHaveURL(new RegExp("from=" + manilaDay()))
  await expect(
    page.locator(".metric").filter({ hasText: "Property page views" }).locator("strong"),
  ).not.toHaveText("0")
  await expect(page.locator(".metric").filter({ hasText: "Inquiry conversion" })).toContainText(
    "1 total inquiries",
  )
  const download = page.waitForEvent("download")
  await page.getByRole("button", { name: "Export report" }).click()
  const csv = readFileSync(await (await download).path(), "utf8")
  expect(csv).toContain("Business")
  expect(csv).toContain("The Palm House, Alabang")
  expect(csv).not.toContain(payload.email)
  await visit(page, "/admin/settings")
  await page.locator("[name=business]").fill("Verified Realty QA")
  await page.locator("[name=broker]").fill("Example QA Broker")
  await page.getByRole("button", { name: "Credentials", exact: true }).click()
  await page.locator("[name=license]").fill("QA-123456")
  await page.getByRole("button", { name: "Contacts", exact: true }).click()
  await page.locator("[name=email]").fill("broker@example.test")
  await page.getByRole("button", { name: "Save website changes" }).click()
  await expect(page.getByRole("button", { name: "Review cleanup" })).toBeVisible()
  await page.getByRole("button", { name: "Review cleanup" }).click()
  const remove = page.getByRole("button", { name: "Remove demo data", exact: true })
  await expect(remove).toBeDisabled()
  await page.getByLabel("Type REMOVE DEMO to confirm").fill("REMOVE DEMO")
  await remove.click()
  await expect(page.getByRole("button", { name: "Review cleanup" })).toHaveCount(0)
  await expect(page.locator("[name=business]")).toHaveValue("Verified Realty QA")
  await expect(page.locator(".launch-panel")).toContainText("Search indexing is off")
  await page.getByRole("link", { name: "Replace the privacy and terms templates" }).click()
  await page.locator("[name=privacy]").fill("Reviewed privacy policy for automated testing.")
  await page.locator("[name=terms]").fill("Reviewed terms for automated testing.")
  await page.getByRole("button", { name: "Save website changes" }).click()
  await expect(page.locator(".toast")).toContainText("Website settings saved")
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/mortgage-calculator")
  await visit(page, "/")
  await expect(page.getByText("Demo mode", { exact: true })).toHaveCount(0)
  await expect(page.locator("body")).not.toContainText("Aurea Realty")
  await expect(page.locator("body")).toContainText("New listings are on the way")
  await visit(page, "/admin/leads")
  await page.getByRole("button", { name: "Owner Review" }).click()
  await expect(page.locator(".private-submission .status-tag")).toHaveText("Accepted")
  expect((await page.request.get(link!)).status()).toBe(200)
  expect((await request.get(link!)).status()).toBe(404)
})
