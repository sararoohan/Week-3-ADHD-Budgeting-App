-- Migration: add_profile_onboarded_at
-- Adds profiles.onboarded_at: the moment the user finished first-run setup (null = not yet).
--
-- Why a dedicated column: the app routes a brand-new user to /setup and everyone else to
-- /dashboard. It must not guess "has this user set up?" from the data — opening_balance_cents
-- = 0 is a valid real value (someone can genuinely start with nothing), so it is not a
-- sentinel. A null/non-null timestamp is an explicit, honest signal.
--
-- Additive and nullable, so it needs no backfill: any pre-existing account simply has a null
-- here and is sent through setup once. Matches ADR-0022 conventions (calculated values stay
-- out of the table; this is a recorded fact, not a calculated one).

alter table public.profiles
  add column if not exists onboarded_at timestamptz;
