import { loginSchema } from "@/lib/validation"
import { signIn, logout } from "@/lib/server/auth"
import { bodyJson, errorResponse, json, rateLimit, sameOrigin } from "@/lib/server/http"
export async function POST(req: Request) {
  try {
    sameOrigin(req)
    await rateLimit(req, "login", 8, 900)
    const { email, password } = loginSchema.parse(await bodyJson(req))
    await signIn(email, password)
    return json({ ok: true })
  } catch (e) {
    return errorResponse(e)
  }
}
export async function DELETE(req: Request) {
  try {
    sameOrigin(req)
    await logout()
    return json({ ok: true })
  } catch (e) {
    return errorResponse(e)
  }
}
