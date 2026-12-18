# Decision Log — ADHD Budgeting App

Source: repo-native (git history + working-session decisions); not condensed from a Notion spec.

A log of **product, UX/UI, strategy, and process** decisions and the reasoning behind them.
Technical/architecture decisions live as ADRs in [`adr/`](adr/) — this log **complements** them, it does
not duplicate them. The point is to preserve the *why* behind the calls (useful for a portfolio
case study), not just the final state.

## How to use this log
- **A technical / architecture decision?** → write an ADR ([`adr/`](adr/); see [adr/README.md](adr/README.md)).
  Add a pointer here only if it also carried a product/UX rationale worth remembering.
- **A product, UX/UI, strategy, or process decision?** → add an entry below: date, category, the
  decision, and *why*. Newest first.
- **Never rewrite history.** Correct a past call with a *new* entry that supersedes it (same rule as the
  ADRs), so the trail stays honest.

---

## Decisions (newest first)

### 2026-12-17 — Reminders confirmed in MVP #1 (Phase 2), not deferred to MMP
- **Category:** strategy / scope (clarification)
- **Decision:** Bill **reminders (email + in-app)** stay **in MVP #1** as **Must**, sequenced in
  **Phase 2 ("Make it usable")** behind the Phase-1 core loop — they are *not* moved to MMP. A
  backlog-review question asked whether the reminders cards had already been deferred; the record
  (docs/mvp1-scope.md + the Epic 4 cards: T-5, FR-15a, FR-15b, FR-16) shows they had not.
- **Why:** "the app does the remembering for you" is the signature ADHD differentiator (vision +
  design-guideline #2), so it stays in the product definition. What *was* deferred earlier is only
  the **push/SMS** reminder channels and **add-to-calendar** (FR-33, a Could) — MVP #1 is email +
  in-app. Keeping reminders as Phase 2 means the Phase-1 core loop (setup → safe-to-spend →
  purchases → see bills & due dates) ships first; reminders may simply not be reached during the
  class without any change to scope — a **schedule** fact, deliberately kept distinct from an **MMP**
  demotion.

### 2026-12-17 — T-13 status reconciled to its 2026-12-13 deferral (board had lagged)
- **Category:** process / backlog hygiene
- **Decision:** Moved the **T-13** card (formal Terms + Privacy Policy drafts) from **Ready to
  Implement → Backlog** and **Priority Must → Could**, matching the 2026-12-13 deferral already
  recorded on the card. T-13 now tracks only the deferred formal-drafts work (parked for
  MMP / post-class); the kept MVP slice — the one-line *"not financial advice / test version /
  made-up numbers"* notice — remains shipped in **FR-1 (Done)**.
- **Why:** The 2026-12-13 right-sizing deferred the formal drafts but left the card sitting in
  Ready to Implement, so the board implied queued work that was actually deferred. Reconciling the
  status (rather than deleting the card) keeps the deferred work visible and accounted for if the
  project continues past the class — defer, never silently drop.

### 2026-12-17 — Stand up the Playwright + axe runtime harness now; keep the full BDD suite as post-launch work
- **Category:** process / quality / scope
- **Decision:** With five real screens shipped, **execute ADR-0024's trigger** and stand up the
  runtime test harness in Phase 1: Playwright (phone-first + desktop) + axe, with a **light axe scan
  and a happy-path smoke per screen**, wired into CI for the unauthenticated screens. Deliberately
  **scoped out:** converting each ticket's BDD/Gherkin into a full e2e suite (left as the owner's
  post-launch homework) and **Lighthouse / T-10** speed gates (still deferred). Pulled **T-9 Setup**
  and **T-11 Setup** into Phase 1; the Phase-3 "Check" halves stay on their phase gate. Recorded as
  the complementary **[ADR-0029](adr/0029-stand-up-runtime-quality-gates-phase-1.md)** (references
  ADR-0024, does not supersede it).
- **Why:** ADR-0024 always planned for these gates to come online "when there are real screens to
  check" — that condition is now met, so this is executing policy, not reversing it. Building the full
  BDD suite now would over-commit Phase 1 to an open-ended, screen-by-screen effort and delay the
  infrastructure everything else depends on; a light baseline gives every PR a real accessibility net
  without that cost. The scope boundary is deliberate scope-discernment: *truly necessary to stand up
  the harness and protect accessibility now?* — yes; *the full scenario suite?* — valuable, but owner
  work for after launch. CI covers the unauthenticated screens; the signed-in ones were intended to
  run locally against a one-time sign-in — honest about what each gate can and can't measure.
- **Update (during rollout, 2026-12-17):** Google refuses OAuth sign-in inside an
  automation-controlled browser, so even a one-time *manual* Playwright sign-in is rejected ("this
  browser or app may not be secure"). The signed-in screens therefore **can't be auto-scanned via
  Google at all** — their specs skip and their accessibility stays a **manual** check (as FR-7 / FR-37
  already did). Automating them is **deferred** to a follow-up that mints a **test-only, non-Google
  Supabase session** (a seeded test user used only by the harness; the app's Google-only sign-in stays
  as ADR-0008 decided — we are *not* adding email login to the product). Chose this (option A) over
  building the session path now to keep this change in the light-harness scope; the follow-up is to be
  ticketed and recorded as its own ADR when built.

### 2026-12-14 — FR-10 split: ship "add a purchase" now (FR-10a), defer category to FR-10b
- **Category:** product / scope
- **Decision:** Build **FR-10a (Add a purchase)** with amount (required), date (defaults to today),
  and an optional free-text note — and **defer the category field** to a new card **FR-10b
  (Categorize a purchase)**. The `spending_entries.category` column already exists, so no migration is
  needed when FR-10b is built.
- **Why:** MVP #1 has no category *system* — no fixed category list, no grouping, no spend-by-category
  view — for the field to feed. Collecting a raw category now would store data nothing uses and add
  input friction to the app's fastest, most-repeated action. Note-only keeps "log a purchase in
  seconds" genuinely fast; category lands when there's a feature that reads it (pairs naturally with
  FR-34, edit a spending entry). Lens: *truly necessary for MVP to work and be useful?* — category is not.

### 2026-12-14 — Safe-to-spend is payday-anchored for MVP #1; irregular-income + comprehension flagged
- **Category:** product / UX / scope
- **Decision:** MVP #1 safe-to-spend stays **payday-anchored** — one number "until the next payday" — and
  income is **required at setup**. Supporting **irregular / no-regular income** is explicitly **out of MVP #1**
  and tracked as its own design problem (new card **FR-39**). The dashboard's "no income" state is a
  defensive placeholder (not reachable while setup requires income).
- **Why / open questions** (surfaced while building the FR-5/6 dashboard, 2026-12-14):
  - The model **assumes a pay cycle.** Many in the audience (gig / irregular earners) have no set payday;
    defaulting to "add your income" — or treating its absence as an error — can read as "you're doing it
    wrong," against the **no-shame** principle. Needs a deliberate design ("what does *safe to spend* mean
    with no payday?"), not a quick patch → FR-39.
  - **"Until payday" may not be intuitive** for users who don't think in pay cycles or balance a bank account
    in their head. Logged as an **assumption to validate** with real users (co-design), per the design
    guidelines' honesty note.
  - The **"over until payday" state is the model working as intended** — it warns when bills due *before*
    payday exceed money on hand (exactly the "payday comes after the bills" case). **Prevention** (an early
    heads-up when a bill can't be covered — FR-18; the impulse pause; "ways forward" on the over screen —
    6.2.4) lives in **later-phase features**, not the over screen itself; the over screen is the honest
    safety net when it still happens.
- **Scope outcome:** FR-5/6 ship payday-anchored now; FR-39 carries the irregular-income design, paired with
  the deferred FR-3 skip-income path and FR-4 ("record money coming in, *optionally* scheduled").

### 2026-12-13 — Sign-up notice trimmed to one line
- **Category:** UX / product / scope
- **Decision:** FR-1's four-line sign-up notice → **one in-product line, "not financial advice."**
  - The "test version is normal" reassurance is folded into **FR-1 AC2** (the one sentence shown right
    before Google's screen), where it actually helps — it exists to explain the unfamiliar `supabase.co`
    app name on Google's consent screen, so that's where it belongs.
  - **"Use made-up numbers"** was tester guidance, not a user rule (no bank link, so real vs fake makes no
    difference to the app) → removed from the product and parked as a **tester-onboarding note** card
    (roadmap; likely not exercised this project, but kept so the caveat isn't forgotten).
  - **"The app is free"** → dropped from sign-up (an about/FAQ line at most).
- **Why:** right-size to what a user actually needs at sign-up — keep the one honest disclaimer, move the
  rest to where it belongs. Nothing dropped silently: the original AC stays on FR-1 under a scope-decision
  note, and the tester caveat stays on the roadmap.

### 2026-12-13 — MVP #1 scope right-sizing (defer/drop pass)
- **Category:** strategy / scope
- **Lens:** *is it truly necessary for the MVP to work and be useful?* Each call is also noted on its
  backlog card — nothing deleted, so the original rigor stays visible as part of the trail.
- **Decisions:**
  - **Sign out of all devices → deferred to MMP** (single-device sign-out suffices for a class test app).
    FR-1 AC6, T-3 AC5. Split into its own tracked card (2026-12-13) so both parents are freed of it.
  - **Separate preview Supabase project → dropped for MVP #1** — one Supabase project; preview deploys
    share it (fake/disposable data); add a preview DB only if this ever uses real data. T-1 AC4 / TA-2.
  - **Account deletion → kept, minimal** — confirm → cascade-delete account + data → goodbye; the strict
    atomic delete (incl. error/reminder history) and sign-out-everywhere are deferred to MMP. Privacy /
    data-ownership is a graded theme, so a basic delete stays in MVP #1. FR-32a, T-3 AC6.
  - **Download my data / CSV export (FR-32b) → deferred to MMP** — not required for the core loop;
    Priority → Could, moved to Backlog; FR-32a no longer depends on it.
  - **Flexible-spending buffer (FR-38) → kept in MVP #1 as a later-phase "Could"** (Phase 2 nice-to-have),
    *not* MMP — a real ADHD differentiator, but safe-to-spend works with the buffer treated as zero. New
    card FR-38 created.
  - **FR-3 onboarding → single form for MVP #1; 3-step wizard + resume → new later-phase "Could."** The
    shipped single-form setup is the must-have (a working budget in one short session); the stepped wizard
    (one question per screen, "Step 2 of 3", resume) becomes an enhancement. FR-3 stays in Development
    until its single-form AC (hints + "What does this change?" explainer, ends-on-safe-to-spend, recorded
    checks) is built/verified — a split makes a card honestly completable, not automatically Done.

### 2026-12-13 — Foundation & quality cards (T-6…T-14) right-sizing
- **Category:** strategy / scope (same lens: truly necessary for the MVP to work and be useful?).
- Verified the Phase-0 foundation/quality cards against their ACs and the codebase. Most are partly
  delivered by the feature slices; the automated runtime gates (axe, Lighthouse, Playwright) are already
  deferred per ADR-0024 — wired into CI once real screens exist, not run against the bare shell.
- **Decisions:**
  - **T-14 — defer the 30-day error-log cleanup job.** The privacy-safe `error_events` table is built; a
    retention cron is ceremony for a class app with fake data.
  - **T-13 — defer formal Terms + Privacy Policy drafts** (not MVP for a class project on fake data). Keep
    only the short inline notice (test version, made-up numbers, not financial advice), which lives in FR-1.
  - **T-9 — fold the plain-language wording guide into `docs/design-guidelines.md`** rather than a separate
    artifact. Accessibility stays essential, done per-ticket.
  - **Status:** T-6, T-7, T-12, T-14 → Development (partly built, small remainder); T-9, T-10, T-11, T-13
    stay Ready to Implement.
  - **T-6 / T-7 Setup/Check split:** decided to split, matching T-9–T-14 — the Phase-0 baseline (Setup) and
    the end-of-project final security/privacy pass (Check) are genuinely two units of work at two times;
    the Check half is *tracked*, not dropped, as evidence of the discernment.
  - **T-7 Setup and T-14 Setup → Done** (2026-12-13): verified against the schema (no health/bank/diagnosis
    fields; `error_events` = time/type/screen only; `check_ins` separate; cascade-delete present). T-14's
    30-day cleanup job split into its own deferred card so the Setup card's scope is honestly complete.
  - **FR-2 AC3 + T-12 README built** (2026-12-13, quick wins): the no-bank-link sentence added to
    first-run setup; README rewritten with the real setup steps. Both move to Done on merge. The
    no-bank copy is kept inline (matches existing screen copy), migrating to a content file with the
    T-13 notice copy (ADR-0021) rather than standing up a content-file system for one sentence.

### 2026-12-13 — Dashboard slice before promoting `staging` → `main`
- **Category:** strategy / sequencing
- **Decision:** Build the dashboard (real safe-to-spend) on `staging` before the first `staging → main`
  production promotion.
- **Why:** `main` deploys to production (Vercel). The first promotion should launch a demonstrable
  end-to-end core loop (setup → dashboard), not onboarding in isolation.

### 2026-12-13 — Allow a negative (overdrawn) opening balance
- **Category:** product / UX
- **Decision:** The setup opening-balance field accepts a negative number (e.g. `-50`). Income and bill
  amounts stay strictly positive.
- **Why:** The balance must reflect reality. If an overdrawn user can't start negative, their first
  deposit makes the app overstate what they actually have — the opposite of the trust this app exists to
  build.
- **Implementation:** `dollarsToCents(..., { allowNegative: true })` for the opening balance only.
  Cross-ref ADR-0009 (integer cents), ADR-0022 (schema).

### 2026-12-13 — Setup screen framing and copy
- **Category:** UX/UI / content
- **Decisions:**
  - Title **"Let's get you set up"**, *not* "Set up your budget" — "budgeting" implies
    allocation/bucketing, which is a later phase; don't promise it on day one.
  - Subtitle **"Nothing's locked in — adjust anytime"** — lower the stakes (ADHD-friendly; no fear of a
    wrong first entry).
  - Opening-balance section heading **"Your money right now."**
  - **Income** copy sets expectations: add your one regular/repeating income now; log one-off money
    (side gig, gift, bonus) anytime after setup.
  - **Bills** copy offers an explicit skip *and* says bills can be added later from the Bills screen.
- **Why:** Calm, low-pressure, accurate-expectations tone; say plainly what the app does now vs. later so
  nothing feels missing or broken.

### 2026-12-13 — Skip-a-bill affordance: keep the form, one button
- **Category:** UX/UI
- **Decision:** On the bills step, keep the bill form visible with a single "Finish setup" button; empty
  bill rows are filtered out on submit. Rejected alternatives: starting with no rows, or adding a
  separate "Skip" button under the form.
- **Why:** A dedicated skip button *invites* skipping; an empty start hides the feature. Leaving the form
  visible keeps the invitation to add a bill while still letting users move on by leaving it blank.

### 2026-12-13 — Defer linking the Supabase CLI
- **Category:** process / tooling
- **Decision:** Keep applying migrations by hand (Supabase SQL editor); don't link the Supabase CLI for
  in-repo applied-migration history yet.
- **Why:** Linking mid-build needs a baseline/repair step for already-applied migrations; low value right
  now. **Follow-up:** write an ADR if/when the CLI is adopted. Cross-ref ADR-0022 (migrations are the
  source of truth for schema).

---

## Standing product & strategy decisions (established earlier; sources cited)
- **MVP #1 only — no MMP / "later" features** (no bank links, debt/credit tools, multiple recurring
  incomes, or savings goals). *Source: CLAUDE.md, [mvp1-scope.md](mvp1-scope.md).* Why: class project —
  prove the core loop first.
- **Agile thin vertical slices, hardest plumbing first:** Google auth (PR #20) → pure money module,
  authored test-first (PR #31) → data-layer boundary (PR #33) → first-run onboarding (PR #40) → dashboard
  (next). *Source: git history / PR commit messages.* Why: de-risk the core before building features.
- **Savings goals / bucketing / allocation → MMP.** *Source: [mvp1-scope.md](mvp1-scope.md); reconfirmed
  2026-12-13.* Why: MVP #1 is tracking + safe-to-spend, not allocation; keep the first release clean and
  non-overwhelming.
- **One recurring income + unlimited one-off deposits** (multiple recurring incomes = MMP). *Cross-ref
  ADR-0020.*
- **Google sign-in only, no passwords.** *Cross-ref ADR-0008.*
