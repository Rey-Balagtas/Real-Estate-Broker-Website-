import { catalog } from "@/lib/server/public"
import { Browse } from "@/components/public/browse"
export const metadata = { title: "Saved properties", robots: { index: false } }
export default async function Favorites() {
  return <Browse homes={await catalog()} favorites />
}
