import { cookies } from "next/headers"
import { randomBytes } from "node:crypto"
import { isLocal, required } from "./env"
import { supabase } from "./supabase"
import { verifyDemo } from "./local-user"
import { hash } from "./http"
import { insert, now, AppError } from "./sql"
import { read, transact } from "./database"

const key = () => (isLocal() ? "broker_local" : "__Host-broker")
const lifetime = 60 * 60
type Session = { email: string; user_id: string }
export async function signIn(email: string, password: string) {
  let user_id = ""
  if (isLocal()) {
    if (verifyDemo(email, password)) user_id = "local-admin"
  } else {
    const client = supabase()
    const { data, error } = await client.auth.signInWithPassword({ email, password })
    if (!error && data.user?.email_confirmed_at && data.user.id === required("SUPABASE_ADMIN_ID"))
      user_id = data.user.id
    if (data.session) await client.auth.signOut({ scope: "local" })
  }
  if (!user_id) throw new AppError("Sign-in failed. Check your email and password.", 401)
  const token = randomBytes(32).toString("base64url")
  await transact(async (db) => {
    await db.query("delete from admin_sessions where expires_at <= $1", [now()])
    await insert(db, "admin_sessions", {
      token_hash: hash(token),
      email,
      user_id,
      expires_at: new Date(Date.now() + lifetime * 1000).toISOString(),
    })
  })
  ;(await cookies()).set(key(), token, {
    path: "/",
    httpOnly: true,
    secure: !isLocal(),
    sameSite: "strict",
    maxAge: lifetime,
  })
}
export async function session() {
  const token = (await cookies()).get(key())?.value
  if (!token) return null
  const [user] = await read((db) =>
    db.query<Session>(
      "select user_id,email from admin_sessions where token_hash=$1 and expires_at>$2 and user_id=$3",
      [hash(token), now(), isLocal() ? "local-admin" : required("SUPABASE_ADMIN_ID")],
    ),
  )
  return user ?? null
}
export async function requireAdmin() {
  const user = await session()
  if (!user) throw new AppError("Sign in again to continue.", 401)
  return user
}
export async function logout() {
  const jar = await cookies(),
    token = jar.get(key())?.value
  if (token) await transact((db) => db.query("delete from admin_sessions where token_hash=$1", [hash(token)]))
  jar.set(key(), "", { path: "/", maxAge: 0, secure: !isLocal(), httpOnly: true, sameSite: "strict" })
}
