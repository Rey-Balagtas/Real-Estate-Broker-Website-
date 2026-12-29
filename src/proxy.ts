import { NextResponse, type NextRequest } from "next/server"
import { randomBytes } from "node:crypto"

function policy(nonce: string) {
  const development = process.env.NODE_ENV === "development"
  return [
    "default-src 'self'",
    "script-src 'self' 'nonce-" + nonce + "' 'strict-dynamic'" + (development ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://*.maptiler.com",
    "connect-src 'self'" + (development ? " ws: wss:" : ""),
    "font-src 'self' data:",
    "media-src 'self' blob:",
    "object-src 'none'",
    "frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com https://my.matterport.com https://kuula.co",
    "frame-ancestors 'self'",
    "form-action 'self'",
    "base-uri 'none'",
  ].join("; ")
}

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname
  const admin = path === "/admin" || path.startsWith("/admin/")
  // The server independently validates this cookie before any private read.
  const key = process.env.BROKER_MODE === "supabase" ? "__Host-broker" : "broker_local"
  if (admin && path !== "/admin/login" && !request.cookies.has(key)) {
    return NextResponse.redirect(new URL("/admin/login", request.url))
  }

  // Next applies this request's nonce to its own initial scripts during SSR.
  const nonce = randomBytes(18).toString("base64")
  const csp = policy(nonce)
  const headers = new Headers(request.headers)
  headers.set("x-nonce", nonce)
  headers.set("Content-Security-Policy", csp)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set("Content-Security-Policy", csp)
  if (admin) {
    response.headers.set("Cache-Control", "private, no-store")
    response.headers.set("X-Robots-Tag", "noindex, nofollow")
  }
  return response
}

// Nonces require dynamically rendered HTML. Omit files and static metadata.
export const config = {
  matcher: [
    "/",
    "/admin/:path*",
    "/properties/:path*",
    "/buy",
    "/sell",
    "/contact",
    "/match",
    "/about",
    "/book",
    "/compare",
    "/favorites",
    "/mortgage-calculator",
    "/terms",
    "/privacy",
  ],
}
