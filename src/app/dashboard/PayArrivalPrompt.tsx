"use client";

// FR-7: the one calm next step — "Did your pay arrive?" — shown when a scheduled payday has come
// but its pay isn't recorded yet (ADR-0028). It is a quiet, passive card, never a pop-up or an
// alert that repeats (acceptance #3): it simply waits on the home screen until answered. The
// expected amount is prefilled and editable (a late/smaller paycheck is just a changed number);
// confirming records the arrival and safe-to-spend updates (the server action revalidates).
//
// Dollars are parsed to whole cents here for a snappy feel, but the server action re-validates the
// amount and recomputes the payday before it writes (see ./actions.ts and ./confirm-pay.ts).

import { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, InputAdornment, Paper, Stack, TextField, Typography } from "@mui/material";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import { dollarsToCents, formatCents } from "@/lib/money";
import { formatCalendarDateFriendly } from "@/lib/dates";
import { confirmPayArrival } from "./actions";

export interface PayArrivalPromptProps {
  /** The scheduled payday we are asking about (YYYY-MM-DD). */
  paydayDate: string;
  /** The schedule's expected amount, prefilled into the field. */
  expectedAmountCents: number;
}

/** Whole cents → a plain editable dollar string like "1200.00" (no "$", the field has an adornment). */
function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

export default function PayArrivalPrompt({ paydayDate, expectedAmountCents }: PayArrivalPromptProps) {
  const [amount, setAmount] = useState(() => centsToInput(expectedAmountCents));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  // "Not yet" dismisses the card for this view only; it stays waiting and returns on the next load.
  const [dismissed, setDismissed] = useState(false);

  // On success the form (with the focused "Yes" button) is replaced by the status message. Move
  // focus there so a keyboard / screen-reader user keeps their place instead of landing on <body>
  // (WCAG 2.2 focus order; the aria-live region also announces it).
  const statusRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (done) statusRef.current?.focus();
  }, [done]);

  async function handleConfirm(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const amountCents = dollarsToCents(amount);
    if (amountCents === null || amountCents <= 0) {
      setError("Please enter an amount greater than zero, like 1,200.00.");
      return;
    }

    setSaving(true);
    try {
      const result = await confirmPayArrival({ amountCents });
      if (!result.ok) {
        // Server rejected it — keep everything on screen so they can fix and retry ("nothing lost").
        setError(result.error);
        setSaving(false);
        return;
      }
      // Success: announce it, then the server's revalidate removes this card and refreshes the number.
      setDone(true);
    } catch {
      setError("Something went wrong saving that. Your amount is still here — please try again.");
      setSaving(false);
    }
  }

  if (dismissed) return null;

  return (
    <Paper
      component="section"
      // The labelling h2 only exists in the question state; in the success state the status
      // message carries its own role="status"/aria-live, so drop the now-absent reference.
      aria-labelledby={done ? undefined : "pay-arrival-title"}
      variant="outlined"
      sx={{ p: { xs: 2.5, sm: 3 }, borderRadius: 2, bgcolor: "action.hover" }}
    >
      {done ? (
        <Stack
          ref={statusRef}
          tabIndex={-1}
          direction="row"
          spacing={1.5}
          sx={{ alignItems: "center", outline: "none" }}
          role="status"
          aria-live="polite"
        >
          <PaymentsOutlinedIcon color="primary" aria-hidden />
          <Typography>Nice — your pay&rsquo;s counted. Updating your number&hellip;</Typography>
        </Stack>
      ) : (
        <Box component="form" onSubmit={handleConfirm} noValidate>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <PaymentsOutlinedIcon color="primary" aria-hidden />
              <Typography id="pay-arrival-title" variant="h6" component="h2">
                Did your pay arrive?
              </Typography>
            </Stack>

            <Typography color="text.secondary">
              Your pay was expected {formatCalendarDateFriendly(paydayDate)}. It&rsquo;s waiting to be
              counted — confirm it so your safe-to-spend is up to date.
            </Typography>

            <TextField
              label="Amount that arrived"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              fullWidth
              helperText={`We filled in your usual ${formatCents(expectedAmountCents)} — change it if your pay was different.`}
              slotProps={{
                input: {
                  startAdornment: <InputAdornment position="start">$</InputAdornment>,
                },
              }}
            />

            {error && (
              <Alert severity="error" role="alert">
                {error}
              </Alert>
            )}

            <Stack
              direction={{ xs: "column-reverse", sm: "row" }}
              spacing={1.5}
              sx={{ justifyContent: "flex-end" }}
            >
              <Button onClick={() => setDismissed(true)} color="inherit" disabled={saving}>
                Not yet
              </Button>
              <Button type="submit" variant="contained" disableElevation disabled={saving}>
                {saving ? "Saving…" : "Yes, it arrived"}
              </Button>
            </Stack>
          </Stack>
        </Box>
      )}
    </Paper>
  );
}
