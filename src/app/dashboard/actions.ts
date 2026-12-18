"use server";

// Server actions for the dashboard's write flows (FR-10a). Everything the browser sends is
// re-validated here before any write (CLAUDE.md trust boundary); the signed-in user comes from
// getUser() — server-verified, never a browser-supplied id — and RLS independently scopes every
// row to its owner. After a write we revalidate /dashboard so the server-computed safe-to-spend
// reflects the change immediately (FR-10a AC4).

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validatePurchase, type PurchaseDraft } from "./add-purchase";
import { validateConfirmedAmount } from "./confirm-pay";
import { loadPendingPayArrival } from "@/data/pay-arrival";
import { isValidAmountCents } from "@/domain/money";
import { isValidIsoDate } from "@/lib/dates";

export type AddPurchaseResult = { ok: true; id: string } | { ok: false; error: string };

/**
 * Add a purchase. Validates on the server, inserts one `spending_entries` row as the signed-in
 * user, and revalidates the dashboard. Returns the new row id so the caller can offer Undo
 * (FR-10a AC5). A failed save returns a friendly message and writes nothing (AC6).
 */
export async function addPurchase(draft: PurchaseDraft): Promise<AddPurchaseResult> {
  const check = validatePurchase(draft);
  if (!check.ok) return { ok: false, error: check.error };
  const { amountCents, entryDate, note } = check.value;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Your session ended. Please sign in again." };
  }

  const { data, error } = await supabase
    .from("spending_entries")
    .insert({
      user_id: user.id,
      amount_cents: amountCents,
      entry_date: entryDate,
      type: "purchase",
      note,
    })
    .select("id")
    .single();
  if (error || !data) {
    return { ok: false, error: "We couldn't save that. Nothing was lost — please try again." };
  }

  revalidatePath("/dashboard");
  return { ok: true, id: data.id as string };
}

/**
 * Undo a just-added purchase (FR-10a AC5). Hard-deletes the row the user just created; RLS and
 * the explicit user_id filter make sure they can only remove their own entry. Editing or deleting
 * older entries is a separate, later feature (FR-34 / FR-35), so this stays deliberately minimal.
 */
export async function undoPurchase(id: string): Promise<{ ok: boolean }> {
  if (typeof id !== "string" || id.trim() === "") return { ok: false };

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false };

  const { error } = await supabase
    .from("spending_entries")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("type", "purchase"); // only ever undo a purchase, never a refund or other entry kind
  if (error) return { ok: false };

  revalidatePath("/dashboard");
  return { ok: true };
}

export type EditPurchaseResult = { ok: true } | { ok: false; error: string };

/**
 * Edit an existing purchase (FR-34): overwrite its amount, date and note in place (ADR-0019 — no
 * history, no undo-edit). The browser sends the new values; they are re-validated here with the
 * SAME rules as adding one (validatePurchase), since the editable fields are identical. The update
 * is scoped to the signed-in owner by both RLS and an explicit user_id filter on the
 * server-verified id, so a user can only ever change their own entry (AC3). Category is out of
 * scope — it is deferred with FR-10b (no category is captured anywhere yet; decision log
 * 2026-12-17). On success we revalidate the dashboard so safe-to-spend reflects the edit at once
 * (AC2). A failed save writes nothing and returns a friendly message so the caller can keep the
 * user's changes on screen with Try again (AC4).
 */
export async function editPurchase(
  id: string,
  draft: PurchaseDraft,
): Promise<EditPurchaseResult> {
  if (typeof id !== "string" || id.trim() === "") {
    return { ok: false, error: "We couldn't find that entry. Please refresh and try again." };
  }
  const check = validatePurchase(draft);
  if (!check.ok) return { ok: false, error: check.error };
  const { amountCents, entryDate, note } = check.value;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Your session ended. Please sign in again." };
  }

  const { data, error } = await supabase
    .from("spending_entries")
    .update({ amount_cents: amountCents, entry_date: entryDate, note })
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("type", "purchase") // only purchases are editable from this surface
    .select("id")
    .single();
  if (error || !data) {
    return { ok: false, error: "We couldn't save that change. Nothing was lost — please try again." };
  }

  revalidatePath("/dashboard");
  return { ok: true };
}

/** A deleted entry, held so the client can offer Undo and restore it exactly (FR-35, ADR-0019). */
export type DeletedEntry = {
  id: string;
  amountCents: number;
  entryDate: string;
  note: string | null;
  createdAt: string;
};

export type DeleteEntryResult =
  | { ok: true; entry: DeletedEntry }
  | { ok: false; error: string };

/**
 * Delete a purchase (FR-35): a hard delete (ADR-0019 — no tombstone), scoped to the owner. We
 * first read the row back so the caller can hold it in memory and offer Undo, then delete it, then
 * return the captured entry. Both reads and the delete are owner-scoped by RLS and an explicit
 * user_id filter on the server-verified id (AC4). Safe-to-spend recomputes on the next load via
 * the revalidate (AC3).
 *
 * Linked refunds: ADR-0019 says deleting a purchase that has linked refunds warns and cascades
 * (the FK is ON DELETE CASCADE) and Undo restores the set together. Refunds have no creation UI
 * yet (FR-36), so a linked refund cannot exist in MVP #1 — this path handles the single purchase.
 * When refunds ship, revisit here to capture and restore the cascaded set and add the warning.
 */
export async function deleteEntry(id: string): Promise<DeleteEntryResult> {
  if (typeof id !== "string" || id.trim() === "") {
    return { ok: false, error: "We couldn't find that entry. Please refresh and try again." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Your session ended. Please sign in again." };
  }

  // Capture the full row first, so Undo can re-insert it exactly (original id and created_at —
  // ADR-0019). Owner-scoped, so one user can never read another's entry.
  const { data: row, error: readError } = await supabase
    .from("spending_entries")
    .select("id, amount_cents, entry_date, note, created_at")
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("type", "purchase")
    .single();
  if (readError || !row) {
    return { ok: false, error: "We couldn't remove that. Nothing was lost — please try again." };
  }

  const { error: deleteError } = await supabase
    .from("spending_entries")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("type", "purchase");
  if (deleteError) {
    return { ok: false, error: "We couldn't remove that. Nothing was lost — please try again." };
  }

  revalidatePath("/dashboard");
  return {
    ok: true,
    entry: {
      id: row.id as string,
      amountCents: row.amount_cents as number,
      entryDate: row.entry_date as string,
      note: (row.note as string | null) ?? null,
      createdAt: row.created_at as string,
    },
  };
}

/**
 * Restore a just-deleted purchase (FR-35 Undo). Re-inserts the entry with its ORIGINAL id and
 * created_at (ADR-0019), so any future reference to it (a refund link) and its ordering survive.
 * The values came from the user's own row moments ago, but we re-validate defensively on the
 * server anyway (TA-5) and set the owner from the server-verified session — never a browser id.
 */
export async function restoreEntry(entry: DeletedEntry): Promise<{ ok: boolean }> {
  if (
    !entry ||
    typeof entry.id !== "string" ||
    entry.id.trim() === "" ||
    !isValidAmountCents(entry.amountCents) ||
    !isValidIsoDate(entry.entryDate)
  ) {
    return { ok: false };
  }
  const note =
    typeof entry.note === "string" && entry.note.trim() !== "" ? entry.note : null;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false };

  const insertRow: Record<string, unknown> = {
    id: entry.id,
    user_id: user.id,
    amount_cents: entry.amountCents,
    entry_date: entry.entryDate,
    type: "purchase",
    note,
  };
  // Preserve original ordering when we have a valid timestamp; otherwise let the DB default it.
  if (typeof entry.createdAt === "string" && !Number.isNaN(Date.parse(entry.createdAt))) {
    insertRow.created_at = entry.createdAt;
  }

  const { error } = await supabase.from("spending_entries").insert(insertRow);
  if (error) return { ok: false };

  revalidatePath("/dashboard");
  return { ok: true };
}

export type ConfirmPayResult = { ok: true } | { ok: false; error: string };

/**
 * Confirm that expected pay arrived (FR-7). The browser sends only the amount (the expected value,
 * or an edited one — e.g. a smaller paycheck); it is re-validated here (TA-5). The PAYDAY is
 * recomputed on the server from the schedule — never trusted from the browser — by re-deriving the
 * waiting payday (ADR-0028). We then insert one `deposits` row linked to the income schedule, dated
 * at that payday, and revalidate the dashboard so safe-to-spend reflects it at once (TA-2).
 *
 * Recording a payday is idempotent end to end: the load-pending check skips the common repeat (the
 * payday is no longer waiting once a deposit exists), and the partial unique index on
 * (schedule_id, deposit_date) is the backstop for a concurrent double-confirm (two devices at once)
 * that could slip past the check — its unique violation is treated below as "already recorded", so
 * a paycheck is never counted twice.
 */
export async function confirmPayArrival(draft: { amountCents: number }): Promise<ConfirmPayResult> {
  const check = validateConfirmedAmount(draft);
  if (!check.ok) return { ok: false, error: check.error };
  const { amountCents } = check.value;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Your session ended. Please sign in again." };
  }

  // Server-side source of truth for WHICH payday this records — the browser never supplies the date.
  const pending = await loadPendingPayArrival(supabase);
  if (!pending) {
    // Nothing is waiting (already recorded, or no payday yet). Nothing to do; keep the view fresh.
    revalidatePath("/dashboard");
    return { ok: true };
  }

  const { error } = await supabase.from("deposits").insert({
    user_id: user.id,
    schedule_id: pending.scheduleId,
    amount_cents: amountCents,
    deposit_date: pending.paydayDate,
  });
  if (error) {
    // 23505 = unique violation: a concurrent confirm already recorded this payday. The pay IS in,
    // so this is success, not a failure — don't write a second row, just refresh the view.
    if (error.code === "23505") {
      revalidatePath("/dashboard");
      return { ok: true };
    }
    return { ok: false, error: "We couldn't save that. Nothing was lost — please try again." };
  }

  revalidatePath("/dashboard");
  return { ok: true };
}
