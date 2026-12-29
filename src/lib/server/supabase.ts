import { createClient } from "@supabase/supabase-js"
import { required } from "./env"
export function supabase(storage = false) {
  return createClient(
    required("SUPABASE_URL"),
    required(storage ? "SUPABASE_SECRET_KEY" : "SUPABASE_PUBLISHABLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  )
}
