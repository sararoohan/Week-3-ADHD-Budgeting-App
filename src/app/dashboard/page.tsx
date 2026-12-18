// The protected dashboard — the live safe-to-spend view (FR-5, FR-6).
//
// This is a SERVER component: the guard and the money calculation both run on the server, from
// stored data, never from values the browser sends (CLAUDE.md trust boundary). The money module
// returns the number AND the per-bill set-aside lines together, so the breakdown can't disagree
// with the amount (FR-6 TA-3). This file is the data/auth boundary; SafeToSpendView does the view.

import { redirect } from "next/navigation";
import { Box, Button, Container, Stack, Typography } from "@mui/material";
import LogoutIcon from "@mui/icons-material/Logout";
import SettingsIcon from "@mui/icons-material/Settings";
import { createClient } from "@/lib/supabase/server";
import { loadSafeToSpendInput, loadBillNamesById } from "@/data/safe-to-spend";
import { loadPendingPayArrival } from "@/data/pay-arrival";
import { loadRecentEntries } from "@/data/recent-entries";
import { computeSafeToSpend } from "@/domain/money";
import { dashboardHeadline } from "./headline";
import { SafeToSpendView } from "./SafeToSpendView";
import PayArrivalPrompt from "./PayArrivalPrompt";
import AddPurchase from "./AddPurchase";
import RecentEntries from "./RecentEntries";

export default async function DashboardPage() {
  const supabase = await createClient();

  // getUser() re-checks with Supabase that the login is real. No valid user -> login.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  // First-run gate: anyone who hasn't finished setup is sent there first.
  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarded_at")
    .eq("id", user.id)
    .single();
  if (!profile?.onboarded_at) {
    redirect("/setup");
  }

  // Compute safe-to-spend on the server from stored data. The bill names and the FR-7 pay-arrival
  // check don't depend on the safe-to-spend result, so load them alongside it rather than in a
  // waterfall. We reuse `input.asOfDate` for the pay-arrival check so it doesn't re-load the profile.
  const input = await loadSafeToSpendInput(supabase);
  const [billNames, pendingPay, recentEntries] = await Promise.all([
    loadBillNamesById(supabase),
    // FR-7: is a payday waiting for its pay to be recorded? If so, the dashboard shows one calm
    // "Did your pay arrive?" next step (ADR-0028). Null when pay is recorded or no payday has arrived.
    loadPendingPayArrival(supabase, input.asOfDate),
    // FR-34 / FR-35: the short peek of recent purchases to edit or delete from (plus whether
    // there are more, so we can offer a "See all" link to the full Purchases page — FR-40).
    loadRecentEntries(supabase),
  ]);
  const result = computeSafeToSpend(input);
  const headline = dashboardHeadline(result);

  const firstName = ((user.user_metadata?.full_name as string | undefined) ?? "")
    .trim()
    .split(" ")[0];

  const setAside = result.billsSetAside.map((bill) => ({
    name: billNames.get(bill.billId) ?? "A bill",
    amountCents: bill.amountCents,
  }));

  // SERVER ACTION: clears the httpOnly cookie, then redirects to login.
  async function signOut() {
    "use server";
    const supabase = await createClient();
    await supabase.auth.signOut();
    redirect("/login");
  }

  return (
    <Container maxWidth="sm">
      <Box sx={{ minHeight: "100dvh", py: { xs: 5, sm: 8 }, px: 2 }}>
        <Stack
          direction="row"
          sx={{
            justifyContent: "space-between",
            alignItems: "center",
            mb: { xs: 5, sm: 7 },
          }}
        >
          <Typography color="text.secondary">{firstName ? `Hi, ${firstName}` : "Hi"}</Typography>
          <Stack direction="row" sx={{ alignItems: "center" }}>
            <Button
              href="/settings"
              size="small"
              color="inherit"
              startIcon={<SettingsIcon />}
            >
              Settings
            </Button>
            <form action={signOut}>
              <Button type="submit" size="small" color="inherit" startIcon={<LogoutIcon />}>
                Sign out
              </Button>
            </form>
          </Stack>
        </Stack>

        <SafeToSpendView
          headline={headline}
          availableNowCents={result.availableNowCents}
          openingBalanceCents={result.openingBalanceCents}
          moneyInArrivedCents={result.moneyInArrivedCents}
          netSpendingCents={result.netSpendingCents}
          billsDueBeforePaydayCents={result.billsDueBeforePaydayCents}
          safeToSpendCents={result.safeToSpendCents}
          setAside={setAside}
        />

        {/* FR-7: the one next step — confirm expected pay that's waiting to be counted (ADR-0028). */}
        {pendingPay && (
          <Box sx={{ mt: { xs: 4, sm: 5 } }}>
            <PayArrivalPrompt
              paydayDate={pendingPay.paydayDate}
              expectedAmountCents={pendingPay.expectedAmountCents}
            />
          </Box>
        )}

        {/* FR-10a: log a purchase in seconds — one tap, reachable from the main screen. */}
        <Box sx={{ mt: { xs: 4, sm: 5 } }}>
          <AddPurchase />
        </Box>

        {/* FR-34 / FR-35: edit or delete a recent purchase. Only shown once there's something to
            act on, so the screen stays calm for a brand-new user. */}
        {recentEntries.entries.length > 0 && (
          <Box sx={{ mt: { xs: 4, sm: 5 } }}>
            <RecentEntries entries={recentEntries.entries} hasMore={recentEntries.hasMore} />
          </Box>
        )}
      </Box>
    </Container>
  );
}
