// Data-layer boundary for FR-7: is a payday waiting for its pay to be recorded? (ADR-0028.)
// This is the seam between the database (snake_case rows, the clock, the time zone) and the pure
// money module. It loads the active income schedule, the user's local "today", and the deposits
// already linked to that schedule, then lets the pure `pendingPayConfirmation` decide.
//
// Trust boundary (CLAUDE.md): the user comes from `supabase.auth.getUser()` (server-verified),
// never from a browser-supplied id; the explicit `user_id` filter is defense-in-depth on top of
// RLS, which independently scopes every table to its owner.

import type { createClient } from "@/lib/supabase/server";
import { localCalendarDate } from "./as-of-date";
import { pendingPayConfirmation } from "@/domain/money";
import type { RecurringSchedule } from "@/domain/money/types";

/** The resolved server Supabase client (createClient returns a Promise). */
type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

interface ActiveScheduleRow {
  id: string;
  amount_cents: number;
  frequency: RecurringSchedule["frequency"];
  anchor_date: string;
  second_day: number | null;
}

/**
 * A payday waiting on confirmation, plus the schedule id the confirming deposit links to.
 * `scheduleId` is used only by the write path (`confirmPayArrival`); the dashboard reads
 * `paydayDate` and `expectedAmountCents` to prefill the question.
 */
export interface PendingPayArrival {
  scheduleId: string;
  paydayDate: string;
  expectedAmountCents: number;
}

/**
 * Load the one payday (if any) waiting for its pay to be recorded for the signed-in user.
 * Returns null when pay is already recorded for the current period, no payday has arrived yet,
 * or there is no recurring income schedule.
 *
 * @param supabase a server Supabase client carrying the user's session so RLS returns only their rows.
 * @param asOfDate the user's LOCAL calendar date, if the caller already has it (the dashboard does,
 *                 from `loadSafeToSpendInput`). Pass it to skip re-loading the profile's time zone;
 *                 omit it (the write path) to derive it here from the profile.
 */
export async function loadPendingPayArrival(
  supabase: ServerSupabaseClient,
  asOfDate?: string,
): Promise<PendingPayArrival | null> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    throw new Error("loadPendingPayArrival: no authenticated user");
  }
  const userId = user.id;

  // The time zone pins the user's LOCAL "today" (the one `new Date()` allowed outside the money
  // module, at this data boundary — ADR-0027). Only loaded when the caller didn't already supply it.
  let resolvedAsOf = asOfDate;
  if (resolvedAsOf === undefined) {
    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("time_zone")
      .eq("id", userId)
      .single();
    if (profileError || !profileData) {
      throw new Error(
        `loadPendingPayArrival: could not load profile (${profileError?.message ?? "no row"})`,
      );
    }
    resolvedAsOf = localCalendarDate(new Date(), (profileData as { time_zone: string }).time_zone);
  }

  // The single active recurring schedule drives the payday window (ADR-0020); one_time schedules
  // never set a payday. maybeSingle() fails loud if the one-schedule invariant is ever violated.
  const { data: scheduleData, error: scheduleError } = await supabase
    .from("deposit_schedules")
    .select("id, amount_cents, frequency, anchor_date, second_day")
    .eq("user_id", userId)
    .eq("status", "active")
    .neq("frequency", "one_time")
    .maybeSingle();
  if (scheduleError) {
    throw new Error(`loadPendingPayArrival: could not load schedule (${scheduleError.message})`);
  }
  if (!scheduleData) return null; // no recurring income → nothing to wait on
  const scheduleRow = scheduleData as ActiveScheduleRow;

  // Deposits already linked to THIS schedule. Scoping by schedule_id means a one-off deposit (a
  // gift, a sale) can never count as pay arriving (ADR-0028).
  const { data: depositData, error: depositError } = await supabase
    .from("deposits")
    .select("deposit_date")
    .eq("user_id", userId)
    .eq("schedule_id", scheduleRow.id);
  if (depositError) {
    throw new Error(`loadPendingPayArrival: could not load deposits (${depositError.message})`);
  }
  const linkedDepositDates = ((depositData ?? []) as { deposit_date: string }[]).map(
    (d) => d.deposit_date,
  );

  const schedule: RecurringSchedule = {
    frequency: scheduleRow.frequency,
    anchorDate: scheduleRow.anchor_date,
    secondDay: scheduleRow.second_day ?? undefined,
  };

  const pending = pendingPayConfirmation(
    schedule,
    scheduleRow.amount_cents,
    linkedDepositDates,
    resolvedAsOf,
  );
  if (!pending) return null;

  return {
    scheduleId: scheduleRow.id,
    paydayDate: pending.paydayDate,
    expectedAmountCents: pending.expectedAmountCents,
  };
}
