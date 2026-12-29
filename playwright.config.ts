import { defineConfig } from "@playwright/test"
import { randomUUID } from "node:crypto"
import path from "node:path"
import os from "node:os"

const port = 3317
const baseURL = "http://127.0.0.1:" + port
const password = (process.env.E2E_DEMO_PASSWORD ??= randomUUID())
const launchURL = "http://127.0.0.1:" + (port + 1)
function server(url: string) {
  const data = path.join(os.tmpdir(), "aurea-e2e-" + randomUUID())
  return {
    command: "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p " + new URL(url).port,
    url,
    reuseExistingServer: false,
    timeout: 90000,
    env: {
      BROKER_MODE: "demo",
      BROKER_DATA_DIR: data,
      DEMO_ADMIN_PASSWORD: password,
      DEMO_ADMIN_EMAIL: "qa@example.test",
      SITE_URL: url,
      VERCEL: "",
      AWS_LAMBDA_FUNCTION_NAME: "",
      RESEND_API_KEY: "",
    },
  }
}
export default defineConfig({
  testDir: "./tests/browser",
  timeout: 60000,
  expect: { timeout: 10000 },
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL,
    browserName:
      process.env.PLAYWRIGHT_BROWSER === "webkit"
        ? "webkit"
        : process.env.PLAYWRIGHT_BROWSER === "firefox"
          ? "firefox"
          : "chromium",
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    viewport: { width: 1366, height: 900 },
    actionTimeout: 12000,
  },
  // Never run the destructive cleanup test against the operator's own data.
  webServer: [server(baseURL), server(launchURL)],
  projects: [
    { name: "workflows", testIgnore: /launch\.spec\.ts/ },
    { name: "launch", testMatch: /launch\.spec\.ts/, use: { baseURL: launchURL } },
  ],
})
