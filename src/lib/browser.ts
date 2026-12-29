export async function responseBody<T>(response: Response) {
  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload)
    throw Error(
      payload?.error ||
        (response.status === 413 ? "Choose a smaller image." : "Unable to complete the request. Try again."),
    )
  return payload as T
}
export function post<T>(url: string, payload: unknown) {
  const multipart = payload instanceof FormData
  return fetch(url, {
    method: "POST",
    body: multipart ? payload : JSON.stringify(payload),
    headers: multipart ? undefined : { "Content-Type": "application/json" },
  }).then(responseBody<T>)
}
export async function smallPhoto(file: File, limit = 1800, quality = 0.86) {
  const invalid = () => new Error("Choose a JPEG, PNG or WebP photo under 15 MB.")
  if (file.size > 15000000 || !file.size) throw invalid()
  // Some WebKit file pickers return no MIME type for WebP. Check the file
  // signature before decoding and validate the resulting image on the server.
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const head = String.fromCharCode(...bytes)
  const mime = head.startsWith("\xff\xd8\xff")
    ? "image/jpeg"
    : head.startsWith("\x89PNG\r\n\x1a\n")
      ? "image/png"
      : head.startsWith("RIFF") && head.slice(8) === "WEBP"
        ? "image/webp"
        : ""
  if (!mime) throw invalid()
  // Detach bytes from the picker before the input is reused. Use in-memory files
  // for multipart uploads so the request does not depend on the canvas lifetime.
  const original = await file.arrayBuffer()
  if (!original.byteLength) throw invalid()
  const bitmap = await createImageBitmap(new Blob([original], { type: mime })).catch(() => {
    throw Error("Unable to read this image. Please choose another photo.")
  })
  const scale = Math.min(1, limit / Math.max(bitmap.width, bitmap.height))
  if (scale === 1 && mime === "image/webp" && original.byteLength <= 750000) {
    bitmap.close()
    return new File([original], "photo.webp", { type: mime })
  }
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext("2d")
  if (!context) {
    bitmap.close()
    throw Error("The browser could not open the photo. Try a smaller image.")
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const encode = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
  let blob = await encode("image/webp")
  if (!blob?.size || (blob.type !== "image/webp" && mime !== "image/png"))
    blob = await encode(mime === "image/png" ? "image/png" : "image/jpeg")
  canvas.width = canvas.height = 0
  if (!blob?.size) throw Error("Photo conversion failed. Try a different image.")
  const output = await blob.arrayBuffer()
  if (!output.byteLength) throw Error("The browser returned an empty photo. Reselect the file and try again.")
  return new File([output], "photo." + blob.type.split("/")[1], { type: blob.type })
}
export const acceptImages = "image/webp,image/png,image/jpeg"
export function csvDownload(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return
  const keys = Object.keys(rows[0])
  const escape = (value: unknown) => {
    const text = typeof value === "object" && value ? JSON.stringify(value) : String(value ?? "")
    const safe = typeof value === "string" && /^[\s]*[=+@-]/.test(text) ? "'" + text : text
    return '"' + safe.replaceAll('"', '""') + '"'
  }
  const data = [
    keys.map(escape).join(","),
    ...rows.map((row) => keys.map((k) => escape(row[k])).join(",")),
  ].join("\r\n")
  const url = URL.createObjectURL(new Blob(["\ufeff" + data], { type: "text/csv;charset=utf-8;" }))
  const link = document.createElement("a")
  link.href = url
  link.download = name + ".csv"
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
