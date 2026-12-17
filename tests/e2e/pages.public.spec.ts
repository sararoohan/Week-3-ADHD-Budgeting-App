// Unauthenticated screens: the landing page (`/`) and the login screen (`/login`).
//
// These need no sign-in, so they run everywhere — including in CI on every PR. Each
// gets the two harness checks: a LIGHT happy-path smoke (loads + core thing is there)
// and an axe WCAG 2.2 AA scan (ticket T-9 Setup). This is NOT the full BDD suite.

import { test, expect } from "@playwright/test";
import { expectNoA11yViolations } from "./helpers/a11y";

test.describe("Landing page (/)", () => {
  test("loads and shows the primary call to action", async ({ page }) => {
    await page.goto("/");
    // One clear heading and one main action — the design baseline for every screen.
    // `.first()` guards strict mode against a future second h1 regressing this to a flake.
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /get started/i })).toBeVisible();
  });

  test("has no WCAG 2.2 AA accessibility violations", { tag: "@a11y" }, async ({ page }, testInfo) => {
    await page.goto("/");
    await expectNoA11yViolations(page, testInfo);
  });
});

test.describe("Login (/login)", () => {
  test("loads and shows the Google sign-in button", async ({ page }) => {
    await page.goto("/login");
    await expect(
      page.getByRole("heading", { name: /welcome to adhd budget/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /continue with google/i }),
    ).toBeVisible();
  });

  test("has no WCAG 2.2 AA accessibility violations", { tag: "@a11y" }, async ({ page }, testInfo) => {
    await page.goto("/login");
    await expectNoA11yViolations(page, testInfo);
  });
});
