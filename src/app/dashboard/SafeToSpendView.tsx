// Pure presentation for the safe-to-spend screen (FR-5, FR-6): the one headline plus the FR-6
// breakdown. No data access or auth here — the page computes, this only renders — so it can be
// previewed and tested with mock data for every state (safe / over / no income).

import { Stack, Typography } from "@mui/material";
import { formatCents } from "@/lib/money";
import { formatCalendarDateFriendly } from "@/lib/dates";
import { Breakdown } from "./Breakdown";
import type { DashboardHeadline } from "./headline";

interface SetAsideLine {
  name: string;
  amountCents: number;
}

export interface SafeToSpendViewProps {
  headline: DashboardHeadline;
  availableNowCents: number;
  openingBalanceCents: number;
  moneyInArrivedCents: number;
  netSpendingCents: number;
  billsDueBeforePaydayCents: number;
  safeToSpendCents: number;
  setAside: SetAsideLine[];
}

export function SafeToSpendView({
  headline,
  availableNowCents,
  openingBalanceCents,
  moneyInArrivedCents,
  netSpendingCents,
  billsDueBeforePaydayCents,
  safeToSpendCents,
  setAside,
}: SafeToSpendViewProps) {
  return (
    <Stack spacing={5} sx={{ alignItems: "center", textAlign: "center" }}>
      {headline.kind === "no-income" ? (
        <Stack spacing={1.5} sx={{ alignItems: "center", maxWidth: 380 }}>
          <Typography variant="h4" component="h1">
            Add your income
          </Typography>
          <Typography color="text.secondary">
            Once your income&rsquo;s set up, you&rsquo;ll see what&rsquo;s safe to spend before
            payday.
          </Typography>
          <Typography color="text.secondary">
            You have {formatCents(availableNowCents)} right now.
          </Typography>
        </Stack>
      ) : headline.kind === "over" ? (
        <Stack spacing={1} sx={{ alignItems: "center" }}>
          <Typography variant="overline" sx={{ color: "warning.main" }} aria-hidden>
            Over until payday
          </Typography>
          <Typography
            variant="h2"
            component="h1"
            sx={{ fontWeight: 700, color: "warning.main", lineHeight: 1.1 }}
            aria-label={`${formatCents(headline.overByCents)} over until payday on ${formatCalendarDateFriendly(headline.nextPayday)}`}
          >
            {formatCents(headline.overByCents)}
          </Typography>
          <Typography color="text.secondary" aria-hidden>
            over until payday on {formatCalendarDateFriendly(headline.nextPayday)}
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 360, mt: 1 }}>
            Your bills and spending are a little ahead of your money right now — here&rsquo;s where
            it stands.
          </Typography>
        </Stack>
      ) : (
        <Stack spacing={1} sx={{ alignItems: "center" }}>
          <Typography variant="overline" color="text.secondary" aria-hidden>
            Safe to spend
          </Typography>
          <Typography
            variant="h2"
            component="h1"
            sx={{ fontWeight: 700, color: "success.main", lineHeight: 1.1 }}
            aria-label={`Safe to spend ${formatCents(headline.amountCents)} until payday on ${formatCalendarDateFriendly(headline.nextPayday)}`}
          >
            {formatCents(headline.amountCents)}
          </Typography>
          <Typography color="text.secondary" aria-hidden>
            until payday on {formatCalendarDateFriendly(headline.nextPayday)}
          </Typography>
        </Stack>
      )}

      {headline.kind !== "no-income" && (
        <Breakdown
          openingBalanceCents={openingBalanceCents}
          moneyInArrivedCents={moneyInArrivedCents}
          netSpendingCents={netSpendingCents}
          availableNowCents={availableNowCents}
          billsDueBeforePaydayCents={billsDueBeforePaydayCents}
          safeToSpendCents={safeToSpendCents}
          setAside={setAside}
        />
      )}
    </Stack>
  );
}
