"use client";

// The FR-6 breakdown: one tap reveals how safe-to-spend was reached, so the number can be trusted
// without re-checking every bill. Progressive disclosure keeps the home screen to one key number
// (design principle 7). The lines come straight from the money result, so they add up exactly:
//   starting balance + money in − spending so far = available now
//   available now − bills set aside before payday = safe to spend

import { useId, useState } from "react";
import { Box, Button, Collapse, Divider, Stack, Typography } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { formatCents } from "@/lib/money";

interface SetAsideLine {
  name: string;
  amountCents: number;
}

interface BreakdownProps {
  openingBalanceCents: number;
  moneyInArrivedCents: number;
  netSpendingCents: number;
  availableNowCents: number;
  billsDueBeforePaydayCents: number;
  safeToSpendCents: number;
  setAside: SetAsideLine[];
}

/** One label/amount line. `signed` prefixes a + on positive running-tally rows; a negative value
 *  already formats with its own −. `strong` marks a subtotal (Available now, Safe to spend). */
function Row({
  label,
  cents,
  signed = false,
  strong = false,
}: {
  label: string;
  cents: number;
  signed?: boolean;
  strong?: boolean;
}) {
  const value = cents === 0 ? 0 : cents; // guard against a "-$0.00"
  const prefix = signed && value > 0 ? "+" : "";
  return (
    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
      <Typography sx={{ fontWeight: strong ? 700 : 400 }}>{label}</Typography>
      <Typography sx={{ fontWeight: strong ? 700 : 400 }}>
        {prefix}
        {formatCents(value)}
      </Typography>
    </Box>
  );
}

export function Breakdown(props: BreakdownProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <Box sx={{ width: "100%", maxWidth: 420 }}>
      <Box sx={{ textAlign: "center" }}>
        <Button
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={panelId}
          color="inherit"
          endIcon={
            <ExpandMoreIcon
              sx={{
                transform: open ? "rotate(180deg)" : "none",
                transition: "transform 150ms",
              }}
            />
          }
        >
          {open ? "Hide how this is figured" : "See how this is figured"}
        </Button>
      </Box>

      <Collapse in={open} id={panelId} unmountOnExit>
        <Stack spacing={1.25} sx={{ mt: 2 }}>
          <Row label="Starting balance" cents={props.openingBalanceCents} signed />
          <Row label="Money in (arrived)" cents={props.moneyInArrivedCents} signed />
          <Row label="Spending so far" cents={-props.netSpendingCents} signed />
          <Divider />
          <Row label="Available now" cents={props.availableNowCents} strong />
          <Row
            label="Bills set aside before payday"
            cents={-props.billsDueBeforePaydayCents}
            signed
          />
          {props.setAside.length > 0 && (
            <Stack component="ul" spacing={0.5} sx={{ listStyle: "none", pl: 2, m: 0 }}>
              {props.setAside.map((bill, index) => (
                <Box
                  key={`${bill.name}-${index}`}
                  component="li"
                  sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}
                >
                  <Typography variant="body2" color="text.secondary">
                    {bill.name} — set aside
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {formatCents(bill.amountCents)}
                  </Typography>
                </Box>
              ))}
            </Stack>
          )}
          <Divider />
          <Row label="Safe to spend" cents={props.safeToSpendCents} strong />
        </Stack>
      </Collapse>
    </Box>
  );
}
