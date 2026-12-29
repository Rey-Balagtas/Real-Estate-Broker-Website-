import { createDemoUser } from "../src/lib/server/local-user"
import { transact, closeDatabase } from "../src/lib/server/database"
async function run() {
  const user = createDemoUser()
  await transact((db) => db.query("delete from admin_sessions"))
  console.log("Local demo account created. Previous local sessions were revoked.")
  console.log("Email", user.email)
  console.log("One-time display of password", user.password)
  console.log("Sign in at /admin. Run this command again to rotate the password.")
}
run()
  .catch((e) => {
    console.error(e.message)
    process.exitCode = 1
  })
  .finally(closeDatabase)
