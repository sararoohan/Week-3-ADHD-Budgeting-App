-- Migration: deposits_one_pay_per_payday
-- Enforces the FR-7 invariant that a scheduled payday is recorded at most once (ADR-0028).
--
-- "Did your pay arrive?" writes a deposit linked to the income schedule, dated at the payday.
-- The server only writes when no such deposit exists yet, but that check and the insert are two
-- steps: two concurrent confirms (e.g. the app open on a phone and a laptop) could both pass the
-- check and both insert, counting the same paycheck twice and inflating safe-to-spend — the exact
-- overspend FR-7 exists to prevent. A partial unique index closes that race at the database.
--
-- Scope: only SCHEDULE-LINKED deposits are constrained (schedule_id is not null). One-off deposits
-- (a gift, a sale) carry a null schedule_id and are excluded, so a user can still log several of
-- them on one day — the invariant is "one pay per payday", not "one deposit per day".
--
-- Additive and safe on existing data: the app has never written a schedule-linked deposit before
-- this slice, so there are no duplicates to collide with. Matches ADR-0022 (integrity enforced in
-- the schema, not only in app code) and sits alongside the existing deposits_schedule_id_idx.

create unique index if not exists deposits_one_pay_per_schedule_payday
  on public.deposits (schedule_id, deposit_date)
  where schedule_id is not null;
