import { catalog } from "@/lib/server/public"
import { Browse } from "@/components/public/browse"
export const metadata = { title: "Properties for sale and rent", alternates: { canonical: "/properties" } }
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const homes = await catalog(),
    params = await searchParams
  return <Browse key={JSON.stringify(params)} homes={homes} params={params} />
}
