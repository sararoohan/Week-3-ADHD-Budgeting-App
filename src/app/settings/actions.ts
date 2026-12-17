"use server";

// Server action for the Settings screen (FR-37 AC3: the opening balance is editable later).
// Everything the browser sends is re-validated here before any write (CLAUDE.md trust boundary):
// the signed-in user comes from getUser() — server-verified, never a browser-supplied id — and
// RLS independently scopes the update to that owner (TA-5). After the write we revalidate
// /dashboard so the server-computed safe-to-spend reflects the new starting point at once (TA-2);
// we never store safe-to-spend itself — it is always recomputed from the money module (ADR-0010).

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type UpdateOpeningBalanceResult = { ok: true } | { ok: false; error: string };

/**
 * Update the signed-in user's opening balance (money on hand now), in whole integer cents
 * (ADR-0009). A negative value is allowed — an overdrawn start — so the balance reflects reality
 * (ADR-0013 / ADR-0022). This mirrors the server validation in first-run setup (../setup/actions.ts)
 * so the one stored field is validated the same way wherever it is written.
 */
export async function updateOpeningBalance(draft: {
  openingBalanceCents: number;
}): Promise<UpdateOpeningBalanceResult> {
  // --- Validate on the server; never trust the browser. --------------------------------
  if (!draft || typeof draft !== "object" || !Number.isSafeInteger(draft.openingBalanceCents)) {
    return { ok: false, error: "Please enter the money you have now as a number, like 250." };
  }
  const openingBalanceCents = draft.openingBalanceCents;

  // --- Write, as the signed-in user (RLS scopes the row to them). ----------------------
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Your session ended. Please sign in again." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ opening_balance_cents: openingBalanceCents })
    .eq("id", user.id);
  if (error) {
    return { ok: false, error: "We couldn't save that. Nothing was lost — please try again." };
  }

  // Safe-to-spend is recomputed from stored data (ADR-0010), so refreshing the dashboard is all
  // it takes for the new opening balance to flow through. Refresh settings too so a re-render
  // reads back the saved value.
  revalidatePath("/dashboard");
  revalidatePath("/settings");
  return { ok: true };
}
