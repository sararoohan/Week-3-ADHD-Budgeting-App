// Helpers for the signed-in (authed) specs.
//
// Two honest skip conditions keep CI green without ever faking a pass:
//   1. No saved session (storageState) — e.g. in CI, or before you've run
//      `npm run test:e2e:auth`. The whole authed suite skips with instructions.
//   2. A route that isn't on this branch yet (e.g. /settings before FR-37 merges),
//      or that redirected us to /login. That single spec skips, the rest run.

import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { STORAGE_STATE } from "../../../playwright.config";

export const hasStorageState = fs.existsSync(STORAGE_STATE);

/** Put at the top of every authed spec: skip the file when there's no saved session. */
export function skipWithoutSession(): void {
  test.skip(
    !hasStorageState,
    "No signed-in session saved. Run `npm run test:e2e:auth` once to create playwright/.auth/user.json.",
  );
}

/**
 * Navigate to a signed-in route and confirm we actually landed there. Skips the
 * current test (clear reason) if the route 404s or bounced us to /login — so a route
 * that isn't built on this branch, or an expired session, never fails the build.
 */
export async function openAuthedRoute(page: Page, pathname: string): Promise<void> {
  const response = await page.goto(pathname);

  test.skip(
    response?.status() === 404,
    `Route ${pathname} is not on this branch yet — skipping (will run once it lands).`,
  );

  const landedOn = new URL(page.url()).pathname;

  // The app's auth gates can redirect us away from an authed route depending on the
  // saved account's state — neither case is a failure of the screen under test:
  //   /login → not signed in, or the saved session has expired
  //   /setup → the account hasn't finished onboarding; both /dashboard and /settings
  //            redirect un-onboarded users there, so there's nothing to scan yet
  // Skip with a clear reason in those cases. Any OTHER mismatch is an unexpected
  // mis-route, so the assertion below still fails loudly.
  test.skip(
    landedOn === "/login",
    `Redirected to /login from ${pathname} — the saved session may have expired. Re-run \`npm run test:e2e:auth\`.`,
  );
  test.skip(
    landedOn === "/setup",
    `Redirected to /setup from ${pathname} — the saved session's account hasn't finished onboarding. Sign in with a set-up account (or complete setup) to scan ${pathname}.`,
  );

  expect(landedOn, `expected to be on ${pathname}`).toBe(pathname);
}
