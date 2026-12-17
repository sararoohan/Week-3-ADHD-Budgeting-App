// Signed-in screen: first-run setup (/setup). Needs a saved Google session.
//
// Note: /setup only renders for an account that hasn't finished onboarding. An
// onboarded account is redirected to /dashboard — so if your saved session is for an
// already-set-up account, these specs skip (use a fresh account to scan /setup). Light
// smoke + axe WCAG 2.2 AA scan (T-9 Setup); NOT the full BDD suite.

import { test, expect } from "@playwright/test";
import { expectNoA11yViolations } from "./helpers/a11y";
import { skipWithoutSession } from "./helpers/authed";

skipWithoutSession();

/** Go to /setup; skip (not fail) if the account is already onboarded or got bounced to login. */
async function openSetupOrSkip(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/setup");
  const landedOn = new URL(page.url()).pathname;
  test.skip(
    landedOn === "/dashboard",
    "Saved session is for an already-onboarded account; /setup redirects to /dashboard. Use a fresh account to scan /setup.",
  );
  test.skip(
    landedOn === "/login",
    "Redirected to /login — the saved session may have expired. Re-run `npm run test:e2e:auth`.",
  );
  expect(landedOn).toBe("/setup");
}

test.describe("Setup (/setup)", () => {
  test("loads the first-run setup form", async ({ page }) => {
    await openSetupOrSkip(page);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  });

  test("has no WCAG 2.2 AA accessibility violations", { tag: "@a11y" }, async ({ page }, testInfo) => {
    await openSetupOrSkip(page);
    await expectNoA11yViolations(page, testInfo);
  });
});
