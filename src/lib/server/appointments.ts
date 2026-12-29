import { addDays, manilaDay, slotsFor } from "../utils"
import type { Schedule } from "../domain"
import { getSite } from "./site"
import { type Database, AppError } from "./sql"
export async function takenSlots(db: Database, excludeId = "") {
  const today = manilaDay()
  return db.query<Schedule>(
    "select day,slot from appointments where status in ('Requested','Approved') and day>=$1 and day<=$2 and id<>$3",
    [today, addDays(today, 90), excludeId],
  )
}
export async function ensureAvailable(db: Database, { day, slot }: Schedule, excludeId = "") {
  const { hours } = await getSite(db, true)
  const taken = await takenSlots(db, excludeId)
  if (!slotsFor(day, hours, taken).includes(slot))
    throw new AppError("That time is no longer available. Choose another slot.", 409)
}
