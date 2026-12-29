import { catalog } from "@/lib/server/public"
import { Compare } from "@/components/public/browse"
export const metadata = { title: "Compare properties", robots: { index: false } }
export default async function ComparePage() {
  return <Compare homes={await catalog()} />
}
