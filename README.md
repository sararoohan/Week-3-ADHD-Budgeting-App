# ADHD Budgeting App

A calm, low-friction budgeting app built around a single **safe-to-spend** number, designed for
adults with ADHD. Tech Fleet class project (MVP #1).

**Stack:** Next.js (App Router) · TypeScript · Material UI · Supabase (Postgres + Auth, with Row
Level Security) · Vitest.

The code is organized in three layers so the money rules stay pure and unit-testable:
`presentation` (screens) → `domain` (the pure money module, no DB or UI) → `data` (access + I/O).
See [docs/architecture.md](docs/architecture.md) and the ADRs in [docs/adr](docs/adr).

## Prerequisites

- **Node.js 22.x** (matches CI and the build runtime) and npm.
- A **Supabase** project (free tier is fine) for the database and Google sign-in.

## First-time setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy the template and fill in your own values:

```bash
cp .env.example .env.local
```

`.env.local` is gitignored — never commit real secrets. Fill in:

| Variable | Where to find it | Exposure |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | Browser-safe |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API | Browser-safe |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API | **Server-only** — bypasses RLS, treat like a master key; never use it in a client component |

In production, set the same variables in Vercel → Settings → Environment Variables.

### 3. Set up the database

Apply the migrations in [`supabase/migrations`](supabase/migrations) **in filename order** by
pasting each into the Supabase SQL editor (Supabase → SQL Editor → New query → Run). They create
the schema, table privileges, the sign-up profile trigger, and the onboarding column.

### 4. Enable Google sign-in

In Supabase → Authentication → Providers → **Google**, add your Google OAuth client ID and secret
(these live in the Supabase dashboard, not in app env vars). Add your local and production URLs to
the provider's allowed redirect URLs.

### 5. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build (also the type gate) |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm test` | Run the Vitest unit tests once |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:coverage` | Vitest with coverage (enforced on `src/domain`) |
| `npm run test:e2e` | Playwright end-to-end + axe accessibility, on a phone and a desktop profile |
| `npm run test:a11y` | Just the axe WCAG 2.2 AA accessibility scans |
| `npm run test:e2e:auth` | Scaffolding to capture a signed-in session — currently blocked by Google's automation check (see Browser tests) |

## Browser tests (Playwright + axe)

The end-to-end and accessibility harness drives a real browser and checks each shipped
screen on a **phone profile first, then desktop** (tickets T-9 Setup / T-11 Setup; see
ADR-0017, ADR-0024, ADR-0029). It is intentionally **light** — a happy-path smoke plus an
axe WCAG 2.2 AA scan per screen — not the full ticket-by-ticket BDD suite.

### First run

1. Install the browser Playwright drives (once per machine):

   ```bash
   npx playwright install chromium
   ```

2. Run the checks:

   ```bash
   npm run test:e2e
   ```

   The **unauthenticated** screens (landing, login) run straight away. The **signed-in**
   screens (setup, dashboard, settings) need a saved Google session, so they **skip** until
   you create one.

3. **The signed-in screens (dashboard, settings, setup) aren't auto-scanned yet.** Their sign-in
   is Google-only (ADR-0008), and Google refuses OAuth inside an automation-controlled browser —
   `npm run test:e2e:auth` opens a real browser but Google rejects it with *"this browser or app
   may not be secure."* So those specs **skip**, and those screens' accessibility is checked
   **manually** for now (as the FR-7 / FR-37 work did). A tracked follow-up will add a test-only,
   non-Google Supabase session so they can be scanned automatically — see ADR-0029 and
   [docs/decision-log.md](docs/decision-log.md). The `auth.setup.ts` / `test:e2e:auth` scaffolding
   is kept for that work.

### In CI

Every pull request runs the harness against the **unauthenticated** screens (the signed-in
ones can't be automated non-interactively because sign-in is Google-only). This needs two
repo secrets — the same browser-public Supabase values the app already ships to the client —
under **Settings → Secrets and variables → Actions**:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## Project docs

- [docs/architecture.md](docs/architecture.md) — the overall system plan.
- [docs/adr](docs/adr) — architecture decision records (read these before changing code).
- [docs/design-guidelines.md](docs/design-guidelines.md) — accessibility and UX rules for every screen.
- [docs/decision-log.md](docs/decision-log.md) — product / UX / process decisions and their reasoning.
- [CLAUDE.md](CLAUDE.md) — conventions and guardrails for working in this repo.
