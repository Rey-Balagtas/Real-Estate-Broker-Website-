import path from "node:path"
import {
  Document,
  Page,
  View,
  Text,
  Image as PdfImage,
  Font,
  Link,
  Svg,
  Path,
  renderToBuffer,
} from "@react-pdf/renderer"
import QRCode from "qrcode"
import sharp from "sharp"
import { type Property, type Site } from "../domain"
import { money, address, isEmpty } from "../utils"
import { brochureImage } from "./media"

const fontPath = (name: string) => path.join(process.cwd(), "public", "fonts", name + ".ttf")
Font.register({
  family: "Inter",
  fonts: [{ src: fontPath("inter") }, { src: fontPath("inter-semibold"), fontWeight: 600 }],
})
Font.register({ family: "Playfair", src: fontPath("playfair") })
Font.registerHyphenationCallback((word) => [word])

async function jpg(url: string, width: number) {
  const raw = await brochureImage(url)
  return sharp(raw)
    .flatten({ background: "white" })
    .resize({ width, withoutEnlargement: true })
    .jpeg({ quality: 87 })
    .toBuffer()
}
export async function brochure(p: Property, site: Site, link: string) {
  const c = site.content,
    primary = c.primary,
    gold = c.accent
  const [logo, photos, qr] = await Promise.all([
    c.logo ? jpg(c.logo, 480) : null,
    Promise.all(p.images.slice(0, 3).map((url, i) => jpg(url, i ? 650 : 1450))),
    QRCode.toBuffer(link, { margin: 2, width: 240, errorCorrectionLevel: "M" }),
  ])
  const specs = [
    ["Bedrooms", p.bedrooms],
    ["Bathrooms", p.bathrooms],
    ["Floor area", p.floor_area ? p.floor_area + " m²" : "—"],
    ["Lot area", p.lot_area ? p.lot_area + " m²" : "—"],
    ["Parking", p.parking],
  ]
  const demo = p.demo || site.demo
  const heading = { fontSize: 13, fontWeight: 600, color: primary, marginTop: 13, marginBottom: 6 } as const
  const copy = { fontSize: 10.5, lineHeight: 1.55, color: "#394654" }
  const project = (
    <Document title={p.title + " | " + c.business} author={c.business}>
      <Page
        size="A4"
        style={{
          fontFamily: "Inter",
          fontSize: 10,
          color: primary,
          paddingHorizontal: 34,
          paddingTop: 90,
          paddingBottom: 139,
        }}
      >
        <View
          fixed
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 69,
            backgroundColor: primary,
            paddingHorizontal: 34,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", maxWidth: 360 }}>
            {logo ? (
              <PdfImage src={logo} style={{ width: 150, height: 43, objectFit: "contain" }} />
            ) : (
              <>
                <Svg width="32" height="36" viewBox="0 0 52 54">
                  <Path
                    d="M2 47 L26 4 L50 47 H39 L26 23 L13 47 H2 Z M8 47 L26 14 L44 47 M18 37 H34 M21 32 H31 M16 42 H36"
                    fill="none"
                    stroke={gold}
                    strokeWidth={2}
                  />
                </Svg>
                <Text
                  style={{
                    fontFamily: "Playfair",
                    fontSize: 20,
                    color: "#ffffff",
                    marginLeft: 10,
                    maxWidth: 290,
                  }}
                >
                  {c.business}
                </Text>
              </>
            )}
          </View>
          <Text style={{ fontSize: 9, color: "#ffffff", maxWidth: 155, textAlign: "right" }}>
            {p.reference}
            {demo ? "  /  SAMPLE" : ""}
            {!p.published ? "  /  PRIVATE DRAFT" : ""}
          </Text>
        </View>
        {!!photos.length && (
          <View wrap={false} style={{ flexDirection: "row", height: 221, gap: 5, marginBottom: 16 }}>
            <PdfImage
              src={photos[0]}
              style={{ width: photos.length === 1 ? "100%" : "66%", height: 221, objectFit: "cover" }}
            />
            {photos.length > 1 && (
              <View style={{ flexGrow: 1, gap: 5, width: "33%" }}>
                {photos.slice(1).map((photo, i) => (
                  <PdfImage
                    key={i}
                    src={photo}
                    style={{ height: photos.length === 2 ? 221 : 108, objectFit: "cover" }}
                  />
                ))}
              </View>
            )}
          </View>
        )}
        <Text style={{ fontFamily: "Playfair", fontSize: 25, lineHeight: 1.18, marginBottom: 6 }}>
          {p.title}
        </Text>
        <Text style={{ ...copy, marginBottom: 10 }}>{address(p)}</Text>
        <View
          wrap={false}
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 13,
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: 600 }}>
            {money(p.price)}
            {p.purpose === "For Rent" ? " / month" : ""}
          </Text>
          <Text style={{ fontWeight: 600, fontSize: 10 }}>
            {p.type} / {p.purpose}
          </Text>
        </View>
        <View
          wrap={false}
          style={{
            paddingVertical: 12,
            flexDirection: "row",
            borderColor: "#d8dce1",
            borderTopWidth: 1,
            borderBottomWidth: 1,
          }}
        >
          {specs.map(([label, v]) => (
            <View key={label} style={{ width: "20%", alignItems: "center" }}>
              <Text style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{v}</Text>
              <Text style={{ fontSize: 9, color: "#4b5c68" }}>{label}</Text>
            </View>
          ))}
        </View>
        <Text style={heading} minPresenceAhead={32}>
          {p.completion} / {p.status} / {p.furnishing}
        </Text>
        <Text style={copy}>{p.description}</Text>
        {p.amenities.length > 0 && (
          <>
            <Text style={heading} minPresenceAhead={24}>
              Features and amenities
            </Text>
            <Text style={copy}>{p.amenities.join("   •   ")}</Text>
          </>
        )}
        {!!p.nearby.length && (
          <>
            <Text style={heading} minPresenceAhead={24}>
              Nearby
            </Text>
            <Text style={copy}>{p.nearby.join("   •   ")}</Text>
          </>
        )}
        <View
          fixed
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 117,
            backgroundColor: primary,
            color: "white",
            paddingHorizontal: 34,
            paddingVertical: 18,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <View style={{ maxWidth: 407 }}>
            <Text style={{ fontFamily: "Playfair", fontSize: 16, marginBottom: 5 }}>
              {isEmpty(c.broker) ? c.business : c.broker}
            </Text>
            <Text style={{ fontSize: 10, lineHeight: 1.4 }}>
              {[c.phone, c.email].filter((v) => !isEmpty(v)).join("   /   ")}
            </Text>
            <Text style={{ color: "#eaedf0", fontSize: 8.5, marginTop: 4 }}>
              {[
                isEmpty(c.license) ? "" : "PRC " + c.license,
                isEmpty(c.registration) ? "" : "DHSUD " + c.registration,
              ]
                .filter(Boolean)
                .join("    ")}
            </Text>
            <Text style={{ color: "#e6e8ea", fontSize: 8.5, marginTop: 8 }}>
              {demo
                ? "Fictional example. Stock photography and sample broker details."
                : "Prices and availability subject to confirmation."}
            </Text>
          </View>
          <Link src={link} style={{ color: "white", textDecoration: "none", alignItems: "center" }}>
            <PdfImage src={qr} style={{ width: 66, height: 66 }} />
            <Text style={{ fontSize: 8, marginTop: 5 }}>
              {p.published ? "View listing" : "Link after publishing"}
            </Text>
          </Link>
        </View>
      </Page>
    </Document>
  )
  return renderToBuffer(project)
}
