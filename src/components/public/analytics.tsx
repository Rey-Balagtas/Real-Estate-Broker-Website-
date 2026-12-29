"use client"
import { useEffect, useRef, useSyncExternalStore } from "react"
import { usePathname } from "next/navigation"
function enabled() {
  try {
    return (
      navigator.doNotTrack !== "1" &&
      !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl &&
      localStorage.getItem("broker:privacy") !== "off"
    )
  } catch {
    return false
  }
}
export function visitorId() {
  if (!enabled()) return undefined
  try {
    let id = sessionStorage.getItem("broker:visitor")
    if (!id) {
      id = crypto.randomUUID()
      sessionStorage.setItem("broker:visitor", id)
    }
    return id
  } catch {
    return undefined
  }
}
function listen(callback: () => void) {
  window.addEventListener("broker-privacy", callback)
  return () => window.removeEventListener("broker-privacy", callback)
}
export function AnalyticsControl() {
  const path = usePathname()
  const allowed = useSyncExternalStore(listen, enabled, () => false)
  const last = useRef("")
  useEffect(() => {
    if (!allowed || last.current === path) return
    last.current = path
    const visitor = visitorId()
    if (visitor)
      void fetch("/api/track", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ path, visitor }),
        keepalive: true,
      }).catch(() => {})
  }, [path, allowed])
  return (
    <button
      onClick={() => {
        try {
          localStorage.setItem("broker:privacy", allowed ? "off" : "on")
          sessionStorage.removeItem("broker:visitor")
          window.dispatchEvent(new Event("broker-privacy"))
        } catch {}
      }}
      aria-pressed={allowed}
    >
      Analytics {allowed ? "on" : "off"}
    </button>
  )
}
