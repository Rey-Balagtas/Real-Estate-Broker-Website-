import { test } from "node:test"
import assert from "node:assert/strict"
import { createCanvas } from "@napi-rs/canvas"
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs"
import jsQR from "jsqr"
import { examples } from "../src/lib/server/examples"
import { newSite } from "../src/lib/settings"
import { brochure } from "../src/lib/server/brochure"
import { money } from "../src/lib/utils"

for (const listing of examples(new Date())) {
  test(
    listing.reference + " prints a single A4 page, the peso price and a readable QR without owner data",
    async () => {
      const url = "https://broker.example.test/properties/" + listing.slug
      const bytes = await brochure(listing, newSite(true), url)
      const loading = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true })
      try {
        const pdf = await loading.promise
        assert.equal(pdf.numPages, 1)
        const page = await pdf.getPage(1)
        const text = (await page.getTextContent()).items
          .map((item) => ("str" in item ? item.str : ""))
          .join(" ")
        for (const expected of [
          "Aurea Realty",
          listing.title,
          listing.reference,
          money(listing.price),
          "SAMPLE",
          "Isabel Reyes",
        ])
          assert.ok(text.includes(expected), expected)
        for (const confidential of [
          listing.owner_name,
          listing.owner_contact,
          listing.notes,
          listing.agreement,
        ])
          assert.ok(!text.includes(confidential))
        const viewport = page.getViewport({ scale: 2 })
        const canvas = createCanvas(Math.floor(viewport.width), Math.floor(viewport.height))
        const ctx = canvas.getContext("2d")
        await page.render({
          canvas: canvas as unknown as HTMLCanvasElement,
          canvasContext: ctx as unknown as CanvasRenderingContext2D,
          viewport,
        }).promise
        const square = ctx.getImageData(canvas.width - 269, canvas.height - 234, 269, 234)
        assert.equal(jsQR(square.data, square.width, square.height)?.data, url)
      } finally {
        await loading.destroy()
      }
    },
  )
}
