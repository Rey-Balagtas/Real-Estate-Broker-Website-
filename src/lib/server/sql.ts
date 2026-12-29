// Only server-owned column names may be interpolated. All values are parameters.
export type Param = string | number | boolean | null
export type Database = { query: <T = Record<string, unknown>>(sql: string, args?: Param[]) => Promise<T[]> }
export type Row = Record<string, unknown>
export const now = () => new Date().toISOString()
export function normalize<T>(rows: Row[]): T[] {
  for (const row of rows) {
    for (const key of ["demo", "published", "featured", "completed"]) if (key in row) row[key] = !!row[key]
    for (const key of ["content", "hours", "nearby", "amenities", "interests", "photos"]) {
      if (typeof row[key] === "string") row[key] = JSON.parse(row[key])
    }
    if ("stage" in row && typeof row.preferences === "string") row.preferences = JSON.parse(row.preferences)
  }
  return rows.map((row) => ({ ...row })) as T[]
}
function ident(key: string) {
  if (!/^[a-z_]+$/.test(key)) throw Error("Invalid column")
  return '"' + key + '"'
}
function values(row: Row): Param[] {
  return Object.values(row).map((v) => {
    if (typeof v === "undefined") throw Error("Unexpected missing field")
    return v !== null && typeof v === "object" ? JSON.stringify(v) : (v as Param)
  })
}
export async function insert(db: Database, table: string, row: Row) {
  const keys = Object.keys(row)
  return db.query(
    "insert into " +
      ident(table) +
      " (" +
      keys.map(ident).join(",") +
      ") values (" +
      keys.map((_, i) => "$" + (i + 1)).join(",") +
      ")",
    values(row),
  )
}
export async function update(db: Database, table: string, id: string, row: Row, key = "id") {
  const keys = Object.keys(row)
  const found = await db.query(
    "update " +
      ident(table) +
      " set " +
      keys.map((name, i) => ident(name) + "=$" + (i + 1)).join(",") +
      " where " +
      ident(key) +
      "=$" +
      (keys.length + 1) +
      " returning " +
      ident(key),
    [...values(row), id],
  )
  if (!found.length) throw new AppError("This record no longer exists.", 404)
}
export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}
export async function activity(db: Database, label: string, demo = false) {
  await insert(db, "activity", { id: crypto.randomUUID(), label, demo, created_at: now() })
}
