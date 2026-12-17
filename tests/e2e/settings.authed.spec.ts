// Signed-in screen: Settings — edit opening balance (/settings). Needs a saved session.
//
// This route lands with FR-37 (PR #48). Until it merges into the branch under test,
// `openAuthedRoute` skips these specs automatically (404) — so the harness is ready for
// /settings without failing on branches that don't have it yet. Light smoke + axe WCAG
// 2.2 AA scan (T-9 Setup); NOT the full BDD suite.

import { test, expect } from "@playwright/test";
import { expectNoA11yViolations } from "./helpers/a11y";
import { skipWithoutSession, openAuthedRoute } from "./helpers/authed";

skipWithoutSession();

test.describe("Settings (/settings)", () => {
  test("loads the settings form with a heading", async ({ page }) => {
    await openAuthedRoute(page, "/settings");
    await expect(page.getByRole("heading").first()).toBeVisible();
  });

  test("has no WCAG 2.2 AA accessibility violations", { tag: "@a11y" }, async ({ page }, testInfo) => {
    await openAuthedRoute(page, "/settings");
    await expectNoA11yViolations(page, testInfo);
  });
});
