// Signed-in screen: the dashboard (safe-to-spend). Needs a saved Google session.
//
// Light smoke (loads + the key number and core controls are present) + an axe WCAG
// 2.2 AA scan (T-9 Setup). NOT the full BDD suite — converting each dashboard ticket's
// Gherkin into e2e is deliberately left as owner homework.

import { test, expect } from "@playwright/test";
import { expectNoA11yViolations } from "./helpers/a11y";
import { skipWithoutSession, openAuthedRoute } from "./helpers/authed";

skipWithoutSession();

test.describe("Dashboard (/dashboard)", () => {
  test("loads with the safe-to-spend headline and core controls", async ({ page }) => {
    await openAuthedRoute(page, "/dashboard");
    // The screen's one key number is a level-1 heading.
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    // Core controls that are always present on the dashboard.
    await expect(page.getByRole("button", { name: /sign out/i })).toBeVisible();
  });

  test("has no WCAG 2.2 AA accessibility violations", { tag: "@a11y" }, async ({ page }, testInfo) => {
    await openAuthedRoute(page, "/dashboard");
    await expectNoA11yViolations(page, testInfo);
  });
});
