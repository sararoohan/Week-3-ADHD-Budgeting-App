"use server";

// Server actions for the dashboard's write flows (FR-10a). Everything the browser sends is
// re-validated here before any write (CLAUDE.md trust boundary); the signed-in user comes from
// getUser() — server-verified, never a browser-supplied id — and RLS independently scopes every
// row to its owner. After a write we revalidate /dashboard so the server-computed safe-to-spend
// reflects the change immediately (FR-10a AC4).

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validatePurchase, type PurchaseDraft } from "./add-purchase";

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
