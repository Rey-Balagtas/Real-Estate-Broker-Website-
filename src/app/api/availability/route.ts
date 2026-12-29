import { read } from "@/lib/server/database"
import { takenSlots } from "@/lib/server/appointments"
import { getSite } from "@/lib/server/site"
import { json, errorResponse } from "@/lib/server/http"
import { manilaDay } from "@/lib/utils"
export async function GET() {
  try {
    return json(
      await read(async (db) => ({
        today: manilaDay(),
        hours: (await getSite(db)).hours,
        taken: await takenSlots(db),
      })),
    )
  } catch (e) {
    return errorResponse(e)
  }
}
