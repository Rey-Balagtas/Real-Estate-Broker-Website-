"use client"
import { Button } from "@/components/ui/button"
export default function PageError({ reset }: { reset: () => void }) {
  return (
    <section className="lost">
      <h1>We couldn’t load this page.</h1>
      <p>Please check your connection and try again.</p>
      <Button variant="gold" onClick={reset}>
        Try again
      </Button>
    </section>
  )
}
