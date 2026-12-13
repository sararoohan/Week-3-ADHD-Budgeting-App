"use server";

// Server action for first-run setup. Everything the browser sends is re-validated here
// before any write (CLAUDE.md: "Server actions validate all input on the server. Never trust
// a user_id sent from the browser."). The signed-in user comes from getUser() — server-
// verified — and RLS independently scopes every write to that owner.

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isValidAmountCents, type Frequency } from "@/domain/money";

// MVP #1 happy path offers these recurrence options only. semimonthly is supported by the
// money module but needs a second day-of-month; it is left out of the first-run UI for now
// (a later enhancement), which keeps setup to one simple choice per field.
const INCOME_FREQUENCIES: readonly Frequency[] = ["weekly", "biweekly", "monthly"];
const BILL_FREQUENCIES: readonly Frequency[] = ["one_time", "weekly", "biweekly", "monthly"];

const MAX_BILLS = 100;
const MAX_NAME_LEN = 200;

export interface SetupIncome {
  amountCents: number;
  frequency: Frequency;
  nextPayday: string; // YYYY-MM-DD, the anchor the schedule repeats from
}
export interface SetupBill {
  name: string;
  amountCents: number;
  frequency: Frequency;
  dueDate: string; // YYYY-MM-DD, the bill's next/first due date (its anchor)
}
export interface SetupInput {
  timeZone: string;
  openingBalanceCents: number;
  income: SetupIncome;
  bills: SetupBill[];
}
export type SetupResult = { ok: false; error: string };
// On success this action redirects (throws NEXT_REDIRECT) and never returns a value.

/** A real IANA time zone the data layer can hand to Intl without throwing (ADR-0027). */
function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || tz.trim() === "") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** A real calendar date in `YYYY-MM-DD` form (rejects "2026-13-40" etc.). */
function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function completeSetup(input: SetupInput): Promise<SetupResult> {
  // --- Validate every field on the server; never trust the browser. --------------------
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Something went wrong reading the form. Please try again." };
  }
  if (!isValidTimeZone(input.timeZone)) {
    return { ok: false, error: "We couldn't read your time zone. Please reload and try again." };
  }
  if (!Number.isInteger(input.openingBalanceCents)) {
    return { ok: false, error: "Please enter the money you have now as a number, like 250." };
  }
  const income = input.income;
  if (!income || !isValidAmountCents(income.amountCents)) {
    return { ok: false, error: "Please enter your income amount as a number greater than zero." };
  }
  if (!INCOME_FREQUENCIES.includes(income.frequency)) {
    return { ok: false, error: "Please choose how often your income arrives." };
  }
  if (!isValidIsoDate(income.nextPayday)) {
    return { ok: false, error: "Please pick a valid date for your next payday." };
  }
  const bills = Array.isArray(input.bills) ? input.bills : [];
  if (bills.length > MAX_BILLS) {
    return { ok: false, error: "That's a lot of bills — please add them in smaller batches." };
  }
  for (const bill of bills) {
    const name = typeof bill?.name === "string" ? bill.name.trim() : "";
    if (name === "" || name.length > MAX_NAME_LEN) {
      return { ok: false, error: "Each bill needs a short name." };
    }
    if (!isValidAmountCents(bill.amountCents)) {
      return { ok: false, error: `Please enter an amount for "${name}" greater than zero.` };
    }
    if (!BILL_FREQUENCIES.includes(bill.frequency)) {
      return { ok: false, error: `Please choose how often "${name}" is due.` };
    }
    if (!isValidIsoDate(bill.dueDate)) {
      return { ok: false, error: `Please pick a valid due date for "${name}".` };
    }
  }

  // --- Write, as the signed-in user (RLS scopes every row to them). --------------------
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Your session ended. Please sign in again." };
  }
  const userId = user.id;

  // This runs only during first-run setup (the /setup page redirects away once onboarded).
  // Clear any rows a previous interrupted attempt may have left, so a retry can't create
  // duplicates — there is no completed setup data to lose here.
  const clearSchedules = await supabase.from("deposit_schedules").delete().eq("user_id", userId);
  const clearBills = await supabase.from("bills").delete().eq("user_id", userId);
  if (clearSchedules.error || clearBills.error) {
    return { ok: false, error: "We couldn't start setup. Nothing was saved — please try again." };
  }

  const scheduleInsert = await supabase.from("deposit_schedules").insert({
    user_id: userId,
    name: "Income",
    amount_cents: income.amountCents,
    frequency: income.frequency,
    anchor_date: income.nextPayday,
    status: "active",
  });
  if (scheduleInsert.error) {
    return { ok: false, error: "We couldn't save your income. Nothing was lost — please try again." };
  }

  if (bills.length > 0) {
    const billsInsert = await supabase.from("bills").insert(
      bills.map((bill) => ({
        user_id: userId,
        name: bill.name.trim(),
        amount_cents: bill.amountCents,
        kind: "bill" as const,
        frequency: bill.frequency,
        anchor_date: bill.dueDate,
        status: "active" as const,
      })),
    );
    if (billsInsert.error) {
      return { ok: false, error: "We couldn't save your bills. Please try again." };
    }
  }

  // Set onboarded_at LAST: only a fully written setup flips the user to "done".
  const profileUpdate = await supabase
    .from("profiles")
    .update({
      opening_balance_cents: input.openingBalanceCents,
      time_zone: input.timeZone,
      onboarded_at: new Date().toISOString(),
    })
    .eq("id", userId);
  if (profileUpdate.error) {
    return { ok: false, error: "We couldn't finish setup. Please try again." };
  }

  // Success: leave setup for the dashboard. redirect() throws, so nothing runs after it and
  // it must stay outside any try/catch.
  redirect("/dashboard");
}
