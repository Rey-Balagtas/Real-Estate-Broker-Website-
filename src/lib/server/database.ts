import fs from "node:fs"
import path from "node:path"
import type { DatabaseSync } from "node:sqlite"
import postgres from "postgres"
import { newSite } from "../settings"
import { dataDir, isLocal, required } from "./env"
import { type Database, type Param, normalize, insert } from "./sql"
import { seedDemo } from "./seed"

type State = { queue: Promise<unknown>; sqlite?: DatabaseSync; pg?: ReturnType<typeof postgres> }
const globalStore = globalThis as typeof globalThis & { brokerDb?: State }
const state = (globalStore.brokerDb ??= { queue: Promise.resolve() })

function connectPg() {
  if (!state.pg)
    state.pg = postgres(required("DATABASE_URL"), {
      prepare: false,
      max: 3,
      idle_timeout: 15,
      connect_timeout: 10,
      ssl: "verify-full",
      ...(process.env.DATABASE_CA_CERT
        ? { ssl: { ca: process.env.DATABASE_CA_CERT.replace(/\\n/g, "\n"), rejectUnauthorized: true } }
        : {}),
    })
  return state.pg
}
type SqlRunner = { unsafe: (sql: string, args: Param[]) => PromiseLike<Record<string, unknown>[]> }
export function pgDatabase(connection: SqlRunner): Database {
  return {
    query: async <T>(sql: string, args: Param[] = []) => normalize<T>(await connection.unsafe(sql, args)),
  }
}
async function localConnection() {
  if (!state.sqlite) {
    const { DatabaseSync } = await import("node:sqlite")
    fs.mkdirSync(dataDir(), { recursive: true, mode: 0o700 })
    const db = new DatabaseSync(path.join(dataDir(), "broker.sqlite"))
    db.exec("PRAGMA busy_timeout=15000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;")
    const schema = fs
      .readFileSync(path.join(process.cwd(), "supabase", "migrations", "001_broker.sql"), "utf8")
      .split("-- Supabase only")[0]
    db.exec(schema)
    state.sqlite = db
  }
  const sqlite = state.sqlite
  const adapter: Database = {
    query: async <T>(sql: string, args: Param[] = []) => {
      const bindings: (number | null | string)[] = []
      const text = sql.replace(/\$(\d+)/g, (_, index) => {
        const value = args[Number(index) - 1]
        bindings.push(typeof value === "boolean" ? Number(value) : value)
        return "?"
      })
      return normalize<T>(sqlite.prepare(text).all(...bindings))
    },
  }
  return { sqlite, adapter }
}
async function local<T>(callback: (db: Database) => Promise<T>, write: boolean) {
  const work = state.queue.then(async () => {
    const { sqlite, adapter } = await localConnection()
    if (!sqlite.prepare("select id from website_settings where id='site'").get()) {
      sqlite.exec("begin immediate")
      try {
        if (!sqlite.prepare("select id from website_settings where id='site'").get()) {
          await insert(adapter, "website_settings", { id: "site", ...newSite(true) })
          await seedDemo(adapter)
        }
        sqlite.exec("commit")
      } catch (e) {
        sqlite.exec("rollback")
        throw e
      }
    }
    if (!write) return callback(adapter)
    sqlite.exec("begin immediate")
    try {
      const result = await callback(adapter)
      sqlite.exec("commit")
      return result
    } catch (error) {
      sqlite.exec("rollback")
      throw error
    }
  })
  // SQLite is synchronous. Serialize async callbacks so nobody sees a half-written booking.
  state.queue = work.catch(() => undefined)
  return work
}
export async function read<T>(fn: (db: Database) => Promise<T>): Promise<T> {
  if (isLocal()) return local(fn, false)
  return fn(pgDatabase(connectPg()))
}
export async function transact<T>(fn: (db: Database) => Promise<T>): Promise<T> {
  if (isLocal()) return local(fn, true)
  return (await connectPg().begin(async (tx) => fn(pgDatabase(tx)))) as T
}
export async function closeDatabase() {
  await state.queue
  state.sqlite?.close()
  state.sqlite = undefined
  await state.pg?.end()
  state.pg = undefined
}
