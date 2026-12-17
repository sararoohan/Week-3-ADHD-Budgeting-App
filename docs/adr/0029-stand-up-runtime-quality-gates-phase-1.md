# ADR-0029: Stand up the runtime quality gates (Playwright + axe) in Phase 1 — executing ADR-0024's trigger

## Date and status
2026-12-17. Accepted. (Complements **ADR-0024**; does **not** supersede it.)

## Context
ADR-0024 set a layered-CI policy: the lean Phase-0 pipeline (lint, Vitest, `next build`) runs now,
and the **runtime** gates — Playwright end-to-end, axe accessibility, Lighthouse speed — are added
to CI **"when there are real screens to check,"** each owned by its ticket (axe → T-9, Lighthouse →
T-10, Playwright phone/desktop → T-11). At the time, there were no rendered screens beyond the auth
shell, so wiring those gates would have gated pull requests on checks with nothing meaningful to
measure.

That condition is now met. Five real, interactive screens have shipped to staging across Phase 1 —
the landing page, login, first-run setup, and the dashboard (safe-to-spend + add-purchase +
confirm-pay) — with Settings (edit opening balance) in flight on PR #48. So ADR-0024's own trigger
("when there are real screens to check") has fired, and two of the owning tickets — **T-9 Setup**
(Accessibility & plain-language baseline) and **T-11 Setup** (Phone-first layout baseline) — are
Phase-0 "Ready to Implement" and can now be built against real screens.

The open question is **how much** to build now. The specs' full testing vision (ADR-0017) includes a
complete Playwright suite exercising every main flow. But converting each ticket's BDD/Gherkin into a
full e2e suite is a large, screen-by-screen effort that belongs to the owner's post-launch hardening,
not to standing up the infrastructure. We need to stand up the harness and a meaningful baseline
without over-committing Phase 1 to the full suite.

A hard constraint shapes the CI story: sign-in is **Google-OAuth only** (ADR-0008), which cannot be
automated non-interactively. The app's auth middleware also calls Supabase on every request, so the
app cannot even boot without the browser-public Supabase env vars.

## Options
- **Stand up the harness + a LIGHT baseline now; defer the full suite and Lighthouse (chosen)**
  - Build the Playwright + axe harness with phone-first + desktop projects (T-11 Setup), an axe
    WCAG 2.2 AA scan plus a happy-path smoke per shipped screen (T-9 Setup), and wire it into CI.
  - *Good:* executes ADR-0024's trigger exactly as written; gives every PR a real accessibility net
    on the screens that can run unauthenticated; keeps Phase 1 scoped to infrastructure + a baseline,
    not an open-ended suite; honest about the auth constraint (see Decision).
  - *Bad:* the authed screens' gate runs locally, not in CI, until a session is provided; the full
    BDD coverage is still owed later.
- **Wait until Phase 2–3, per the DoD's original NFR schedule**
  - *Good:* nothing to build now.
  - *Bad:* ignores that the trigger has fired; screens keep shipping with no automated a11y net; the
    retrofit risk ADR-0024 flagged keeps growing.
- **Build the full ticket-BDD e2e suite now**
  - *Good:* maximal coverage from day one.
  - *Bad:* large, screen-by-screen work that over-commits Phase 1; it is the owner's deliberately
    deferred post-launch homework, not harness setup; delays the infrastructure everything else needs.

## Decision
Execute ADR-0024 clause 1: **the runtime gates come online now that there are real screens.** Pull
**T-9 Setup** and **T-11 Setup** into **Phase 1** and stand up the harness:

1. **Tooling:** `@playwright/test` + `@axe-core/playwright`, a `playwright.config.ts` with a
   **phone-first (Pixel 5) and desktop** project pair (T-11 Setup), and npm scripts
   (`test:e2e`, `test:a11y`, `test:e2e:auth`).
2. **Checks:** an **axe WCAG 2.2 AA scan** plus a **light happy-path smoke** per shipped screen
   (T-9 Setup). This is the baseline — **not** the full ticket-BDD-scenario suite.
3. **CI (ADR-0016):** a new job runs the harness on every PR against the **unauthenticated** screens
   (landing, login). It needs the browser-public Supabase secrets
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) so the app's auth middleware can boot.
4. **Authed screens** (setup, dashboard, settings): because Google-OAuth can't be automated
   non-interactively, these run **locally** against a one-time saved session (storageState) and
   **skip** when no session is present — so CI stays honestly green rather than trivially-green or
   red. The saved session is **never committed** (gitignored).
5. **Still deferred:** the full BDD-scenario e2e authoring (owner's post-launch work) and
   **Lighthouse / T-10** (speed) remain deferred. The **Phase-3 "Check" halves** of T-9 and T-11
   (final human a11y pass, cross-browser/phone check) are unaffected and stay on their phase gate.

This ADR **complements** ADR-0024 — it is the sequencing clause firing on schedule, not a reversal —
and leaves ADR-0016 (CI/DevOps) and ADR-0017 (testing strategy) unchanged.

## Consequences
Every pull request now gets an automated accessibility + smoke net on the screens that can run
without sign-in, catching WCAG regressions continuously rather than all at release. The signed-in
screens, however, **cannot be auto-signed-in through Playwright**: Google (ADR-0008) refuses OAuth
inside an automation-controlled browser, so a storageState captured via a Playwright login is not
attainable — discovered during rollout (2026-12-17), the sign-in lands on
`accounts.google.com/signin/rejected` with "this browser or app may not be secure." Their
accessibility therefore stays a **manual** check for now and their specs skip; automating them is
deferred to a follow-up that mints a **test-only, non-Google Supabase session** (e.g. a seeded
email/password test user used only by the harness, with the app's Google-only sign-in unchanged),
to be recorded as its own ADR when built. The public-screen gate is unaffected.
Standing the harness up needs the two browser-public Supabase values added as repo Actions secrets
(a one-time setup step). The board moves honestly: T-9 Setup and T-11 Setup reach Done on their real
merits; T-10 (Lighthouse) and the Phase-3 Check halves stay deferred with their owners; and the full
BDD e2e suite remains explicitly the owner's post-launch task. If the project later adds a
non-interactive test-session path (e.g. a seeded Supabase user), wiring the authed gates into CI is a
small follow-up — recorded then, not now.
