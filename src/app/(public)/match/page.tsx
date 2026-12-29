import { Quiz } from "@/components/public/quiz"
import { catalog, website } from "@/lib/server/public"
export const metadata = { title: "Find my ideal property" }
export default async function Match() {
  const [site, homes] = await Promise.all([website(), catalog()])
  return (
    <div className="wrap narrow-page">
      <Quiz demo={site.demo} homes={homes} image={site.content.hero[2] || site.content.hero[0]} />
    </div>
  )
}
