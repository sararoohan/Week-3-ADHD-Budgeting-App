// Playwright configuration — the runtime test harness (end-to-end + axe accessibility).
//
// Plain-language version: this is the "robot that drives a real browser." It boots
// the app, opens real screens, and checks two things:
//   1. Accessibility (axe) — does each screen meet WCAG 2.2 AA? (ticket T-9 Setup)
//   2. A light happy-path smoke test — does the screen load and its core action work?
//
// It runs on TWO device profiles — a phone first, then a desktop — which is the
// "phone-first layout baseline" (ticket T-11 Setup). This is the harness ONLY; it is
// deliberately NOT the full ticket-by-ticket BDD suite (that is owner homework for later).
//
// How tests are grouped (by filename suffix):
//   *.public.spec.ts  — unauthenticated screens (landing `/`, `/login`). Always run,
//                        including in CI, because they need no sign-in.
//   *.authed.spec.ts  — signed-in screens (setup, dashboard, settings). These need a
//                        saved Google session (storageState). You create it ONCE locally
//                        with `npm run test:e2e:auth`; see README "First run". When no
//                        storageState is present (e.g. CI), these specs SKIP themselves
//                        with a clear message — they never fail trivially-green or red.
//
// See ADR-0017 (testing strategy), ADR-0024 (phased quality gates) and ADR-0029.

import { defineConfig, devices } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

// The port the harness's app runs on. Kept off the usual 3000 so a dev server you
// already have open doesn't collide — unless you point us at it with PLAYWRIGHT_BASE_URL.
const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 3100);
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${PORT}`;

// Where the signed-in Google session is saved. Gitignored — NEVER committed (it is a
// real login session). `storageState` only points at this file when it actually exists,
// so an absent session doesn't crash context creation; the authed specs skip instead.
export const STORAGE_STATE = path.join(__dirname, "playwright/.auth/user.json");
const hasStorageState = fs.existsSync(STORAGE_STATE);

export default defineConfig({
  testDir: "./tests/e2e",
  // Fail the build if a stray `test.only` is committed.
  forbidOnly: !!process.env.CI,
  // CI networks are flaky; one retry there, none locally (fast, honest feedback).
  retries: process.env.CI ? 1 : 0,
  // One worker in CI keeps the single app server calm; parallel locally.
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: BASE_URL,
    // Keep artifacts only when something fails — cheap, useful for debugging.
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },

  projects: [
    // --- auth setup: run ON DEMAND (npm run test:e2e:auth) to mint storageState. ---
    // Headed, with a long timeout, so you can complete Google sign-in by hand. It is
    // NOT a dependency of the authed projects (that would force an interactive login
    // every run); you run it yourself once, then the session is reused until it expires.
    {
      name: "auth-setup",
      testMatch: /auth\.setup\.ts/,
      use: { ...devices["Desktop Chrome"], headless: false },
    },

    // --- Unauthenticated checks: phone first, then desktop. Always run (incl. CI). ---
    {
      name: "mobile-public",
      testMatch: /.*\.public\.spec\.ts/,
      use: { ...devices["Pixel 5"] },
    },
    {
      name: "desktop-public",
      testMatch: /.*\.public\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },

    // --- Signed-in checks: phone first, then desktop. Skip when no storageState. ---
    {
      name: "mobile-authed",
      testMatch: /.*\.authed\.spec\.ts/,
      use: {
        ...devices["Pixel 5"],
        storageState: hasStorageState ? STORAGE_STATE : undefined,
      },
    },
    {
      name: "desktop-authed",
      testMatch: /.*\.authed\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        storageState: hasStorageState ? STORAGE_STATE : undefined,
      },
    },
  ],

  // Boot the app for the tests. Locally we reuse a dev server if you already have one
  // on this port (fast iteration); otherwise we start one. In CI the workflow builds
  // first and we run the production server (`next start`) for realistic behavior.
  webServer: {
    command: process.env.CI
      ? `npx next start --port ${PORT}`
      : `npx next dev --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    // Next.js auto-loads .env.local locally; in CI the public Supabase vars come from
    // the job env (set from repo secrets). stdout/stderr piped so boot errors surface.
    stdout: "pipe",
    stderr: "pipe",
  },
});
