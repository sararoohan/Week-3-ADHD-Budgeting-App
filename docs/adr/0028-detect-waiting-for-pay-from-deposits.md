# ADR-0028: Detect "waiting for pay" from the deposit rows, not a stored flag

## Date and status
2026-12-14. Accepted.

## Context
FR-7 ("plan only from money that has arrived") adds the **"Did your pay arrive?"** confirmation.
When a scheduled payday has come but the pay hasn't been recorded yet, the dashboard must:
1. show that pay as **waiting** (and never count it in safe-to-spend),
2. offer **one** calm next step — the question, prefilled with the expected amount — and
3. **stop asking** once the pay is recorded, without turning into repeated alerts.

The money module is deliberately source-blind (ADR-0020): "expected-vs-arrived is handled by a
row existing, not by matching." Safe-to-spend already counts only deposits dated on/before today,
so an unrecorded expected deposit is simply absent and therefore not counted. What FR-7 still needs
is a **rule for which single payday is waiting** and how we know it has been satisfied — and a
decision on *where that fact lives*. We are mid-build (Phase 1); the schema (`deposits`,
`deposit_schedules`) already exists (ADR-0020, ADR-0022), so the cheap path is one that needs no
new table or migration.

## Options

- **Derive "waiting" from the deposit rows — most recent payday on/before today with no
  schedule-linked deposit on/after it (chosen)**
  - Good: no new table, no migration, nothing stored that can drift (ADR-0010); the deposit row
    *is* the record of arrival (TA-1); the rule is a pure function in the money module
    (ADR-0011, ADR-0027), so it is deterministic and unit-testable; it self-suppresses — once the
    deposit exists the rule returns nothing, so there is no alert loop (acceptance #3); late or
    smaller pay is handled by the user editing the amount before confirming.
  - Bad: if a user misses several paydays, only the **most recent** is surfaced; older unconfirmed
    periods are not back-filled by this flow (they can still be added through the general money-in
    flow later — not in this slice).

- **Match *any* deposit on/after the payday, not only schedule-linked ones**
  - Good: even simpler; leans hardest on ADR-0020's source-blind stance (a dollar is a dollar).
  - Bad: a one-off **gift, sale, or transfer** logged after payday would silently satisfy the
    check, so the user is **never asked** whether their pay arrived and could believe it landed
    when it hasn't. FR-7 asks specifically about **pay**; scoping "arrived" to deposits linked to
    the active income schedule keeps that question honest. **Rejected.**

- **Store an explicit per-payday "confirmed" flag (or an expected-occurrences table)**
  - Good: the waiting/confirmed state is explicit in the data.
  - Bad: a new table + migration, and it stores something we can already calculate from the
    deposit rows — exactly what ADR-0010 forbids; two sources of truth for "did pay arrive" that
    can disagree. **Rejected.**

- **Multi-payday catch-up — prompt for every missed payday**
  - Good: no period is ever missed.
  - Bad: several stacked questions is nagging, against "keep it calm… one next step"
    (design principle 7, FR-21). MVP #1 only needs the current period. **Rejected (revisit for MMP.)**

## Decision
Compute the waiting state purely from stored rows, in the money/domain module:

- A small calendar primitive, **`mostRecentPaydayOnOrBefore(schedule, asOfDate)`** — the mirror of
  the existing forward-looking `nextPayday` — returns the latest scheduled occurrence on or before
  today, or `null` when the schedule's first payday is still in the future.
- **`pendingPayConfirmation(schedule, expectedAmountCents, scheduleLinkedDepositDates, asOfDate)`**
  returns `{ paydayDate, expectedAmountCents }` when that most-recent payday has **no deposit
  linked to the active schedule dated on or after it**, and `null` otherwise. "Arrived" therefore
  means *a schedule-linked deposit exists for this period* — a row existing, per ADR-0020, narrowed
  to the income schedule.

Confirming inserts one `deposits` row with `schedule_id` set to the active schedule,
`deposit_date` = that payday, and `amount_cents` = the amount the user confirmed (the expected
amount, or the edited value). The amount is validated on the server (TA-5); the payday is
**recomputed on the server** from the schedule, never taken from the browser. Safe-to-spend then
counts the deposit through the unchanged ADR-0020 path. No new tables, no stored flags — the one
schema addition is a partial unique index `(schedule_id, deposit_date) WHERE schedule_id IS NOT
NULL`, so a scheduled payday is recorded at most once even if two confirms race (a concurrent
double-confirm's unique violation is treated as "already recorded"); one-off deposits are excluded.

## Consequences
FR-7 becomes a thin write-flow over the existing schema. The "waiting" state is exactly
"`pendingPayConfirmation` returned a prompt," and the prompt disappears on the next render because
the confirming deposit now satisfies the rule — so the question never becomes a recurring alert
(acceptance #3). Because the rule is pure, the Definition-of-Done unit tests fall out directly:
expected pay is not counted until confirmed; a changed amount is counted as entered; only the most
recent payday is surfaced (no catch-up); a one-off deposit after payday does **not** dismiss the
prompt. The one accepted limitation — older missed periods are not back-filled here — is recorded
above and left to a later money-in flow. This decision **refines ADR-0020** (arrival = a row
existing, here scoped to the income schedule) and builds on **ADR-0013** (the "money in that has
arrived" term) and **ADR-0027** (pure calendar-date math); it supersedes nothing.
