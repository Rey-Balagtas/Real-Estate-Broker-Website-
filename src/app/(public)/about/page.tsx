import { website, reviews } from "@/lib/server/public"
import { Broker, MoreAbout, Reviews, Services, Consultation } from "@/components/public/sections"
export const metadata = { title: "About the broker" }
export default async function About() {
  const [site, testimonials] = await Promise.all([website(), reviews()])
  return (
    <>
      <Broker site={site} full />
      <MoreAbout content={site.content} />
      <Services content={site.content} />
      <Reviews reviews={testimonials} />
      <Consultation />
    </>
  )
}
