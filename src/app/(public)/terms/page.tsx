import { website } from "@/lib/server/public"
export const metadata = { title: "Terms and Conditions" }
export default async function Terms() {
  const { content } = await website()
  return (
    <article className="wrap legal-copy">
      <h1>Terms and Conditions</h1>
      <p>{content.terms}</p>
    </article>
  )
}
