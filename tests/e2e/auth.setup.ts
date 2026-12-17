// Auth setup — run this ONCE to capture a signed-in Google session (storageState).
//
// Why this exists: sign-in is Google-OAuth only (ADR-0008), which can't be automated
// non-interactively. So the signed-in e2e checks reuse a session you create by hand:
// you run this, a real browser opens, you click "Continue with Google" and finish the
// Google sign-in, and we save the resulting session to playwright/.auth/user.json
// (gitignored, never committed). The authed specs then reuse that file.
//
// KNOWN LIMITATION (discovered 2026-12-17): Google refuses OAuth sign-in inside an
// automation-controlled browser, so this currently lands on Google's "this browser or app
// may not be secure" screen and does NOT produce a session. It is kept as scaffolding for a
// planned test-only, non-Google Supabase session (see ADR-0029 / docs/decision-log.md). Until
// that lands, the signed-in screens are an a11y check done by hand.
//
// Run it with:  npm run test:e2e:auth
// Re-run it whenever the saved session has expired (authed specs will tell you to).

import { test as setup, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { STORAGE_STATE } from "../../playwright.config";

// This opens a REAL headed browser and waits for a manual Google sign-in, so it must
// never run as part of an ordinary (or CI) test run. It only runs when invoked on
// purpose via `npm run test:e2e:auth`, which sets this flag. The guard is evaluated at
// collection time, so a bare `npx playwright test` skips it without opening a window.
setup.skip(
  !process.env.PLAYWRIGHT_AUTH_SETUP,
  "Interactive sign-in — run it on purpose with `npm run test:e2e:auth`.",
);

setup("capture signed-in Google session", async ({ page }) => {
  // Plenty of time to complete Google sign-in by hand.
  setup.setTimeout(180_000);

  await page.goto("/login");
  await expect(
    page.getByRole("button", { name: /continue with google/i }),
  ).toBeVisible();

  console.log(
    "\n  → A browser window is open. Click 'Continue with Google' and finish signing in.\n" +
      "    We'll save the session once you land on the dashboard or setup screen.\n",
  );

  // Signed-in users land on /dashboard (onboarded) or /setup (first run). Wait for either.
  await page.waitForURL(/\/(dashboard|setup)/, { timeout: 180_000 });

  fs.mkdirSync(path.dirname(STORAGE_STATE), { recursive: true });
  await page.context().storageState({ path: STORAGE_STATE });

  console.log(`\n  ✓ Saved signed-in session to ${STORAGE_STATE}\n`);
});
