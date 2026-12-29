// Uploaded images bypass Next's shared optimizer cache. Serve a small set of
// widths through the media route so a listing's visibility is checked first.
export const imageWidths = [96, 192, 320, 480, 640, 768, 960, 1200, 1440, 1920, 2400]
export function uploadLoader({ src, width }: { src: string; width: number }) {
  return src + "?w=" + (imageWidths.find((n) => n >= width) ?? 2400)
}
