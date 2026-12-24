import { defineConfig, devices } from "@playwright/test";

/**
 * Key-flow tests. Needs `docker compose up -d` (PostgreSQL + Redis);
 * starts the API and the web app itself unless they already run. An API that already
 * runs must use the stand-in for WhatsApp below, or the WhatsApp tests fail.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "off",
    launchOptions: {
      // Optional: point at a preinstalled Chromium instead of `playwright install`.
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    },
  },
  projects: [
    { name: "chromium", testIgnore: "*.alone.spec.ts", use: { ...devices["Desktop Chrome"] } },
    // Changes settings that every clinic shares, so it waits for the others.
    {
      name: "alone",
      testMatch: "*.alone.spec.ts",
      dependencies: ["chromium"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      // Stands in for the WhatsApp gateway; e2e/whatsapp.spec.ts "scans" through it.
      command: "node ../api/test/utils/fake-openwa.ts",
      env: { PORT: "2799", OPENWA_API_KEY: "playwright-openwa-key" },
      url: "http://127.0.0.1:2799/api/health",
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: "pnpm --filter @dentalflow/api start:prod",
      env: { OPENWA_URL: "http://127.0.0.1:2799", OPENWA_API_KEY: "playwright-openwa-key" },
      url: "http://localhost:4000/health",
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: "pnpm start",
      url: "http://localhost:3000",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
