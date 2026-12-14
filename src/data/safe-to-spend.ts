// Data-layer boundary: assemble a SafeToSpendInput for the signed-in user and feed the
// pure money module (ADR-0027). This is the seam between the database (snake_case rows,
// the clock, the time zone) and the clock-free, time-zone-free domain module (camelCase
// plain data). The module computes; this file only gathers and shapes.
//
// Two contracts the module enforces, satisfied here (it throws otherwise):
//   1. `asOfDate` must be the user's LOCAL calendar date — we derive it from the real
//      clock through `profiles.time_zone`, the one `new Date()` allowed outside the
//      domain module (ADR-0027).
//   2. `bills` must include every bill referenced by a `billPayment` — we load ALL of the
//      user's bills (see the note on the bills query below), which satisfies this trivially.
//
// Trust boundary: the user comes from `supabase.auth.getUser()` (server-verified), never
// from a browser-supplied id, and RLS independently scopes every table to its owner.

import type { createClient } from "@/lib/supabase/server";
import { localCalendarDate } from "./as-of-date";
import type {
  SafeToSpendInput,
  DepositInput,
  SpendingEntryInput,
  BillInput,
  BillPaymentInput,
  RecurringSchedule,
} from "@/domain/money/types";

/** The resolved server Supabase client (createClient returns a Promise). */
type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

// --- Row shapes we read (only the columns this boundary needs). ------------------------

interface ProfileRow {
  opening_balance_cents: number;
  flex_buffer_cents: number;
  time_zone: string;
}
interface DepositRow {
  amount_cents: number;
  deposit_date: string;
}
interface SpendingEntryRow {
  id: string;
  amount_cents: number;
  entry_date: string;
  type: "purchase" | "refund";
  refunds_entry_id: string | null;
}
interface BillRow {
  id: string;
  amount_cents: number;
  frequency: BillInput["frequency"];
  anchor_date: string;
  second_day: number | null;
}
interface BillPaymentRow {
  bill_id: string;
  due_date: string;
}
interface DepositScheduleRow {
  frequency: RecurringSchedule["frequency"];
  anchor_date: string;
  second_day: number | null;
}

/**
 * Load everything `computeSafeToSpend` needs for the signed-in user, as plain domain data.
 *
 * @param supabase a server Supabase client from `@/lib/supabase/server`, carrying the
 *                 user's session so RLS returns only their rows.
 */
export async function loadSafeToSpendInput(
  supabase: ServerSupabaseClient,
): Promise<SafeToSpendInput> {
  // Server-verified identity. We never accept a user_id from the browser; RLS also scopes
  // every query below to this same owner.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    throw new Error("loadSafeToSpendInput: no authenticated user");
  }
  const userId = user.id;

  // Profile first: it carries the time zone we need to pin "today" before anything else.
  const { data: profileData, error: profileError } = await supabase
    .from("profiles")
    .select("opening_balance_cents, flex_buffer_cents, time_zone")
    .eq("id", userId)
    .single();
  if (profileError || !profileData) {
    throw new Error(`loadSafeToSpendInput: could not load profile (${profileError?.message ?? "no row"})`);
  }
  const profile = profileData as ProfileRow;

  // Contract #1: asOfDate is the user's LOCAL calendar date. `new Date()` (the live clock)
  // is allowed here — this is the data boundary, outside the domain module (ADR-0027).
  const asOfDate = localCalendarDate(new Date(), profile.time_zone);

  // All of the user's rows. The explicit user_id filter is defense-in-depth on top of RLS
  // (and lets the query planner use the per-table user_id index); it uses the server-verified
  // id, not a browser value. We do NOT filter deposits/spending by date: the module counts
  // only those on-or-before asOfDate itself (safe-to-spend.ts) — pre-filtering here would
  // double-filter and could drop rows the calculation legitimately inspects.
  const [depositsRes, spendingRes, billsRes, billPaymentsRes, scheduleRes] = await Promise.all([
    supabase
      .from("deposits")
      .select("amount_cents, deposit_date")
      .eq("user_id", userId),
    supabase
      .from("spending_entries")
      .select("id, amount_cents, entry_date, type, refunds_entry_id")
      .eq("user_id", userId),
    // Contract #2: load ALL of the user's bills, no status filter. Pausing a bill is not an
    // MVP #1 feature — the `status`/'paused' column exists but no screen ever sets it — and
    // loading every bill guarantees each bill referenced by a bill_payment is present.
    // NOTE: if a pause feature is ever built, paused-bill set-aside semantics needs a
    // decision here AND likely a small module change (today the module sets aside every
    // unpaid occurrence of every bill it receives); revisit this filter then.
    supabase
      .from("bills")
      .select("id, amount_cents, frequency, anchor_date, second_day")
      .eq("user_id", userId),
    supabase
      .from("bill_payments")
      .select("bill_id, due_date")
      .eq("user_id", userId),
    // The single active recurring money-in schedule drives the payday window (ADR-0020).
    // one_time schedules are not recurring, so they never define a payday; expect ≤1 row in
    // MVP, and maybeSingle() fails loud if that invariant is ever violated (ADR-0022).
    supabase
      .from("deposit_schedules")
      .select("frequency, anchor_date, second_day")
      .eq("user_id", userId)
      .eq("status", "active")
      .neq("frequency", "one_time")
      .maybeSingle(),
  ]);

  for (const [label, res] of [
    ["deposits", depositsRes],
    ["spending_entries", spendingRes],
    ["bills", billsRes],
    ["bill_payments", billPaymentsRes],
    ["deposit_schedules", scheduleRes],
  ] as const) {
    if (res.error) {
      throw new Error(`loadSafeToSpendInput: could not load ${label} (${res.error.message})`);
    }
  }

  // Note: the module's DepositInput also allows `scheduleId`, but computeSafeToSpend is
  // source-blind by design (a dollar is a dollar; expected-vs-arrived is handled by a row
  // existing, not by matching, per ADR-0020), so we deliberately omit it from this bundle —
  // this builder carries only what the calculation consumes. The schedule link still lives
  // on the deposits row for the UI and for ON DELETE SET NULL.
  const deposits: DepositInput[] = ((depositsRes.data ?? []) as DepositRow[]).map((d) => ({
    amountCents: d.amount_cents,
    depositDate: d.deposit_date,
  }));

  const spendingEntries: SpendingEntryInput[] = ((spendingRes.data ?? []) as SpendingEntryRow[]).map(
    (e) => ({
      id: e.id,
      amountCents: e.amount_cents,
      entryDate: e.entry_date,
      type: e.type,
      refundsEntryId: e.refunds_entry_id,
    }),
  );

  const bills: BillInput[] = ((billsRes.data ?? []) as BillRow[]).map((b) => ({
    id: b.id,
    amountCents: b.amount_cents,
    frequency: b.frequency,
    anchorDate: b.anchor_date,
    secondDay: b.second_day ?? undefined,
  }));

  const billPayments: BillPaymentInput[] = ((billPaymentsRes.data ?? []) as BillPaymentRow[]).map(
    (p) => ({
      billId: p.bill_id,
      dueDate: p.due_date,
    }),
  );

  const scheduleRow = scheduleRes.data as DepositScheduleRow | null;
  const depositSchedule: RecurringSchedule | null = scheduleRow
    ? {
        frequency: scheduleRow.frequency,
        anchorDate: scheduleRow.anchor_date,
        secondDay: scheduleRow.second_day ?? undefined,
      }
    : null;

  return {
    openingBalanceCents: profile.opening_balance_cents,
    flexBufferCents: profile.flex_buffer_cents,
    deposits,
    spendingEntries,
    bills,
    billPayments,
    depositSchedule,
    asOfDate,
  };
}

/**
 * Bill id → display name for the signed-in user. The safe-to-spend result identifies set-aside
 * bills by id only (the money module is name-blind by design); the dashboard uses this map to
 * label each line in the breakdown (FR-6). RLS scopes the query to the owner; the explicit
 * user_id filter is defense-in-depth on the server-verified id, never a browser value.
 */
export async function loadBillNamesById(
  supabase: ServerSupabaseClient,
): Promise<Map<string, string>> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    throw new Error("loadBillNamesById: no authenticated user");
  }

  const { data, error } = await supabase
    .from("bills")
    .select("id, name")
    .eq("user_id", user.id);
  if (error) {
    throw new Error(`loadBillNamesById: could not load bill names (${error.message})`);
  }

  return new Map(
    ((data ?? []) as { id: string; name: string }[]).map((b) => [b.id, b.name]),
  );
}
