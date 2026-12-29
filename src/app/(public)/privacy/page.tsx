import { website } from "@/lib/server/public"
export const metadata = { title: "Privacy Policy" }
export default async function Privacy() {
  const { content } = await website()
  return (
    <article className="wrap legal-copy">
      <h1>Privacy Policy</h1>
      <p>{content.privacy}</p>
    </article>
  )
}
