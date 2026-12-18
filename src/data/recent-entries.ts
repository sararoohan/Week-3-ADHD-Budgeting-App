// Data-layer boundary: load the signed-in user's most recent spending entries so they can be
// edited (FR-34) or deleted (FR-35) from the dashboard. This is the deliberately MINIMAL list
// those two features need to act on — not the full "where money went" activity view (FR-12 /
// FR-40), which is a separate, later ticket. We cap it short so the dashboard stays calm and
// single-purpose (design-guidelines: one key thing per screen).
//
// Trust boundary: the user comes from `supabase.auth.getUser()` (server-verified), never from a
// browser-supplied id, and RLS independently scopes the query to its owner (ADR-0012).

import type { createClient } from "@/lib/supabase/server";

/** The resolved server Supabase client (createClient returns a Promise). */
type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

/** How many recent entries the dashboard shows — a short PEEK, not a history view. The full
 *  Purchases list is its own page (FR-40); here we show just the latest few so the dashboard
 *  stays calm (design-guidelines: one key thing per screen, ≤5 main choices). */
export const RECENT_ENTRIES_LIMIT = 5;

/** One recent purchase, shaped for the client (camelCase, cents). */
export interface RecentEntry {
  id: string;
  amountCents: number;
  entryDate: string; // YYYY-MM-DD
  note: string | null;
}

interface SpendingEntryRow {
  id: string;
  amount_cents: number;
  entry_date: string;
  note: string | null;
}

/** The dashboard peek: the latest few purchases, plus whether more exist (so the UI can offer a
 *  "See all" link to the full Purchases page — FR-40). */
export interface RecentEntriesPeek {
  entries: RecentEntry[];
  hasMore: boolean;
}

/**
 * Load the user's most recent purchases (newest first) for the dashboard peek, capped at
 * {@link RECENT_ENTRIES_LIMIT}, plus a `hasMore` flag when they have more than that.
 *
 * Only `type = 'purchase'` is listed: purchases are the only spending entry the app creates today
 * (refunds — FR-36 — have no UI yet), and this keeps the list to the entries a user actually logs
 * and wants to fix. Ordered by entry_date then created_at (both descending) so same-day entries
 * keep a stable, most-recent-first order.
 *
 * `hasMore` is derived by asking for one row beyond the cap and checking whether it came back —
 * cheaper than a separate COUNT, and all we need to decide whether to show "See all".
 *
 * @param supabase a server Supabase client carrying the user's session (RLS returns only theirs).
 */
export async function loadRecentEntries(
  supabase: ServerSupabaseClient,
): Promise<RecentEntriesPeek> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    throw new Error("loadRecentEntries: no authenticated user");
  }

  // Explicit user_id filter is defense-in-depth on top of RLS (and lets the planner use the
  // per-table user_id index); it uses the server-verified id, never a browser value. We fetch one
  // extra row to detect "there are more" without a second count query.
  const { data, error } = await supabase
    .from("spending_entries")
    .select("id, amount_cents, entry_date, note")
    .eq("user_id", user.id)
    .eq("type", "purchase")
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(RECENT_ENTRIES_LIMIT + 1);
  if (error) {
    throw new Error(`loadRecentEntries: could not load recent entries (${error.message})`);
  }

  const rows = (data ?? []) as SpendingEntryRow[];
  const hasMore = rows.length > RECENT_ENTRIES_LIMIT;
  const entries = rows.slice(0, RECENT_ENTRIES_LIMIT).map((e) => ({
    id: e.id,
    amountCents: e.amount_cents,
    entryDate: e.entry_date,
    note: e.note,
  }));

  return { entries, hasMore };
}
