import { test } from "node:test"
import assert from "node:assert/strict"
import { bodyJson, errorResponse } from "../src/lib/server/http"
import { contentSchema } from "../src/lib/validation"
import { exampleContent } from "../src/lib/settings"

test("The editor accepts long policies and service descriptions without raising public request limits", async () => {
  const policy = "Mga tuntunin at kundisyon ng pagproseso ng impormasyon. ".repeat(500)
  const content = contentSchema.parse({
    ...exampleContent,
    privacy: policy,
    terms: policy,
    services: Array.from({ length: 12 }, (_, i) => ({
      title: "Service " + i,
      detail: "Service details. ".repeat(260),
    })),
  })
  const changes = { action: "settings", table: "website_settings", data: content }
  const send = () =>
    new Request("http://localhost/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(changes),
    })
  assert.deepEqual(await bodyJson(send(), 1024 * 1024), changes)
  await assert.rejects(bodyJson(send()), (err) => errorResponse(err).status === 413)
  await assert.rejects(
    bodyJson(new Request("http://localhost/", { method: "POST", body: "plain text" })),
    (err) => errorResponse(err).status === 415,
  )
})
