import { transact, closeDatabase } from "../src/lib/server/database"
import { getSite, sampleCount } from "../src/lib/server/site"
import { isLocal } from "../src/lib/server/env"
import { seedDemo } from "../src/lib/server/seed"
import { exampleContent } from "../src/lib/settings"
import { update, now } from "../src/lib/server/sql"
async function run() {
  if (!isLocal() && !process.argv.includes("--confirm-sample-data"))
    throw Error("Add --confirm-sample-data to seed a blank Supabase project.")
  await transact(async (db) => {
    const before = await getSite(db)
    const site = await getSite(db, true)
    if (await sampleCount(db)) {
      console.log("Sample data is already installed.")
      return
    }
    if (
      (
        await db.query(
          "select id from properties union all select id from clients union all select id from appointments limit 1",
        )
      ).length
    )
      throw Error("Only empty demo databases may be seeded.")
    await update(db, "website_settings", "site", {
      demo: true,
      content: before.updated_at ? site.content : exampleContent,
      updated_at: now(),
    })
    await seedDemo(db)
    console.log("Installed sample records.")
  })
}
run()
  .catch((e) => {
    console.error(e.message)
    process.exitCode = 1
  })
  .finally(closeDatabase)
