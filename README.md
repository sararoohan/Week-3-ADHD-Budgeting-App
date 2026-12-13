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

## Project docs

- [docs/architecture.md](docs/architecture.md) — the overall system plan.
- [docs/adr](docs/adr) — architecture decision records (read these before changing code).
- [docs/design-guidelines.md](docs/design-guidelines.md) — accessibility and UX rules for every screen.
- [docs/decision-log.md](docs/decision-log.md) — product / UX / process decisions and their reasoning.
- [CLAUDE.md](CLAUDE.md) — conventions and guardrails for working in this repo.
