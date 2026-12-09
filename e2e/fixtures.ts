import { test as base, type Page } from "@playwright/test";
import { authFile, type Role } from "./support/auth";
import { resetActivity } from "./support/db";

type Fixtures = {
  /** A page signed in as the given seeded account, in its own browser context. */
  as: (role: Role) => Promise<Page>;
  /** Starts the test from the seeded event with no entries, battles or scores. */
  clean: void;
};

export const test = base.extend<Fixtures>({
  as: async ({ browser, baseURL }, use, testInfo) => {
    const contexts: { close: () => Promise<void> }[] = [];
    await use(async (role) => {
      const context = await browser.newContext({
        ...testInfo.project.use,
        baseURL,
        storageState: authFile(role),
      });
      contexts.push(context);
      return context.newPage();
    });
    for (const context of contexts) await context.close();
  },
  clean: [
    async ({}, use) => {
      await resetActivity();
      await use();
    },
    { auto: false },
  ],
});

export { expect } from "@playwright/test";
