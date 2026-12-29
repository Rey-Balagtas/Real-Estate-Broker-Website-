"use client"
import { useReady } from "../ui/use-ready"
import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole } from "lucide-react"
import { Brand } from "../brand"
import type { Content } from "@/lib/domain"
import { post } from "@/lib/browser"
import { Button } from "../ui/button"
export function Login({
  content,
  local,
  generated,
}: {
  content: Content
  local: boolean
  generated: boolean
}) {
  const ready = useReady()
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [show, toggle] = useState(false)
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError("")
    const data = new FormData(e.currentTarget)
    try {
      await post("/api/auth", Object.fromEntries(data))
      window.location.replace("/admin")
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed.")
      setLoading(false)
    }
  }
  return (
    <main className="login-screen">
      <Brand content={content} />
      <section className="login-panel">
        <LockKeyhole size={27} />
        <h1>Broker sign in</h1>
        <p className="muted">Access your private workspace.</p>
        <form method="post" action="/api/auth" inert={!ready} className="stack" onSubmit={submit}>
          <label className="field">
            Email address
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label className="field">
            Password
            <span className="password-line">
              <input
                name="password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => toggle(!show)}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>
          {error && (
            <p className="feedback error" role="alert">
              {error}
            </p>
          )}
          <Button disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
            <ArrowRight />
          </Button>
        </form>
        {local && (
          <p className="demo-hint">
            <strong>Local demo</strong>
            {generated ? (
              <>
                {" "}
                Run <code>npm run demo:admin</code> in the project terminal to create or reset your personal
                sign-in.
              </>
            ) : (
              <> Sign in with the demo credentials configured for this installation.</>
            )}
          </p>
        )}
      </section>
      <Link href="/" className="inline-icon">
        <ArrowLeft size={16} /> Return to website
      </Link>
    </main>
  )
}
