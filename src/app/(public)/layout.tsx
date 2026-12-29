import type { Metadata } from "next"
import { allowIndexing } from "@/lib/settings"
import { isEmpty } from "@/lib/utils"
import { website } from "@/lib/server/public"
import { origin } from "@/lib/server/env"
import { Footer } from "@/components/public/footer"
import { Header, QuickContact } from "@/components/public/navigation"
import "./public.css"

export const dynamic = "force-dynamic"
export async function generateMetadata(): Promise<Metadata> {
  const site = await website(),
    c = site.content
  const brand = isEmpty(c.business) ? "Real Estate Philippines" : c.business
  return {
    metadataBase: new URL(origin()),
    title: { default: brand + " | " + c.seo_title, template: "%s | " + brand },
    description: c.seo_description,
    robots: !allowIndexing(site) ? { index: false, follow: false } : undefined,
    openGraph: {
      title: brand + " | " + c.seo_title,
      description: c.seo_description,
      type: "website",
      locale: "en_PH",
      images: c.hero.length ? [c.hero[0]] : [],
    },
  }
}
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const site = await website(),
    c = site.content
  return (
    <div
      className="public-site"
      style={{ "--navy": c.primary, "--gold": c.accent, "--paper": c.background } as React.CSSProperties}
    >
      <Header content={c} />
      <main id="main">{children}</main>
      <Footer site={site} />
      <QuickContact content={c} demo={site.demo} />
    </div>
  )
}
