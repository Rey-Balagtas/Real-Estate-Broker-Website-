import { ArrowUpRight } from "lucide-react"
function embedUrl(raw: string) {
  try {
    const url = new URL(raw)
    const host = url.hostname.replace(/^www\./, "")
    if (["youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host)) {
      const id = url.searchParams.get("v") || url.pathname.split("/").at(-1)
      if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) return "https://www.youtube-nocookie.com/embed/" + id
    }
    if (["vimeo.com", "player.vimeo.com"].includes(host)) {
      const id = url.pathname.split("/").at(-1)
      if (id && /^\d+$/.test(id)) return "https://player.vimeo.com/video/" + id
    }
    if (["my.matterport.com", "kuula.co"].includes(url.hostname)) return url.href
  } catch {}
}
export function Tour({ url, label }: { url: string; label: string }) {
  const embedded = embedUrl(url)
  return (
    <section className="property-section">
      <h2>{label}</h2>
      {embedded && (
        <iframe
          src={embedded}
          title={label}
          className="tour-frame"
          loading="lazy"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
      <a href={url} className="text-link mt-4" target="_blank" rel="noopener noreferrer">
        Open {label.toLowerCase()} <ArrowUpRight />
      </a>
    </section>
  )
}
