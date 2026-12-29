import { LoaderCircle } from "lucide-react"
export default function Loading() {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="animate-spin" /> Loading…
    </div>
  )
}
