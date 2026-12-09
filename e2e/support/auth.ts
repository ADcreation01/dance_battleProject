import { chromium, type Page } from "@playwright/test";
import { e2eEnv } from "./env";
import { knownMessages, waitForCode } from "./mail";

/** The seeded accounts of supabase/seed.sql, by the role they play in the tests. */
export const accounts = {
  dancer: "dancer@battlekrew.test",
  organizer: "organizer@battlekrew.test",
  approver: "approver@battlekrew.test",
  gate: "gate@battlekrew.test",
  judge: "judge@battlekrew.test",
  admin: "admin@battlekrew.test",
} as const;
export type Role = keyof typeof accounts;

export const authFile = (role: Role) => `e2e/.auth/${role}.json`;

/** Logs in through the login page with the emailed code, as a person would. */
export async function login(page: Page, email: string, baseURL = e2eEnv().appUrl) {
  const before = await knownMessages(email);
  await page.goto(`${baseURL}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a code" }).click();
  const code = await waitForCode(email, before);
  await page.getByLabel("Code").fill(code);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
  // The app attaches staff invited by email (judge, gate, approver) while it loads the session on
  // the first page after login. Wait for that, or the saved login would not have the roles yet.
  await page.getByRole("button", { name: /Switch role/ }).waitFor({ timeout: 30_000 });
}

/** Logs every role in once and keeps the browser state, so each test starts already signed in. */
export async function saveLogins(roles: readonly Role[]) {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const role of roles) {
      const context = await browser.newContext();
      const page = await context.newPage();
      await login(page, accounts[role]);
      await context.storageState({ path: authFile(role) });
      await context.close();
    }
  } finally {
    await browser.close();
  }
}
