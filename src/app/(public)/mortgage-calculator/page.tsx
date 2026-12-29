import { Mortgage } from "@/components/public/mortgage"
import { Consultation } from "@/components/public/sections"
export const metadata = { title: "Mortgage Calculator in Philippine Pesos" }
export default function Calculator() {
  return (
    <>
      <div className="wrap narrow-page">
        <div className="page-intro">
          <h1>Mortgage Calculator</h1>
          <p>Estimate your monthly amortization and see where each payment goes.</p>
        </div>
        <Mortgage />
      </div>
      <Consultation />
    </>
  )
}
