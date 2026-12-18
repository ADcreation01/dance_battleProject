import { defineConfig, devices } from "@playwright/test";
import { e2eEnv, e2eTicketSecret } from "./e2e/support/env";

const env = e2eEnv();
const port = new URL(env.appUrl).port || "3100";

// Mobile first: every test runs on a 360 px phone and on a desktop. They use the Chrome that is
// installed on the machine, so no browser is downloaded. Tests share one database, so they run one
// at a time and each starts by clearing the activity of the previous one.
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: env.appUrl,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // The service worker would serve cached pages; tests should see what the server sends.
    serviceWorkers: "block",
  },
  projects: [
    {
      name: "mobile",
      use: { ...devices["Pixel 5"], channel: "chrome", viewport: { width: 360, height: 800 } },
    },
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        channel: "chrome",
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: {
    command: `pnpm exec next dev -p ${port}`,
    url: `${env.appUrl}/login`,
    reuseExistingServer: true,
    timeout: 180_000,
    env: {
      TICKET_SECRET: e2eTicketSecret,
      APP_URL: env.appUrl,
      NEXT_PUBLIC_SUPABASE_URL: env.supabaseUrl,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: env.anonKey,
      // Ticket emails (PAY-2): the mail route reads the queue with the service role and sends to Mailpit.
      SUPABASE_SERVICE_ROLE_KEY: env.serviceKey,
      MAIL_FROM: "tickets@battlekrew.test",
      MAIL_DEV_URL: env.mailpitUrl,
    },
  },
});
