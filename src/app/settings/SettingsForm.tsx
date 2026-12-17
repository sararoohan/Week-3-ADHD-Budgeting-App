"use client";

// Settings — edit your opening balance (FR-37 AC3). One calm screen, one field, prefilled with
// the value you set at setup, shown in dollars but stored in whole cents. Same patterns as the
// setup form (design-guidelines: plain language, one clear purpose, nothing lost on error — the
// field keeps what you typed if a save fails). Structured so more settings can slot in later.
//
// Dollars are parsed to whole cents here for a snappy feel, but the server action re-validates
// every value before it writes (see ./actions.ts).

import { useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Container,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { dollarsToCents } from "@/lib/money";
import WhatChanges from "../setup/WhatChanges";
import { updateOpeningBalance } from "./actions";

/** Current cents → an editable dollar string for the input (no "$"/commas: the field has a "$"
 *  adornment and dollarsToCents strips them anyway). Negatives read naturally, e.g. -50 → "-50.00". */
function centsToEditableDollars(cents: number): string {
  return (cents / 100).toFixed(2);
}

export default function SettingsForm({ openingBalanceCents }: { openingBalanceCents: number }) {
  const [openingBalance, setOpeningBalance] = useState(() =>
    centsToEditableDollars(openingBalanceCents),
  );
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const statusRef = useRef<HTMLDivElement>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaved(false);

    // Blank counts as $0 (a fine value to have). Negative is allowed — an overdrawn start — so the
    // balance reflects reality (ADR-0013 / ADR-0022). Same rule as setup.
    const openingBalanceCents =
      openingBalance.trim() === ""
        ? 0
        : dollarsToCents(openingBalance, { allowNegative: true });
    if (openingBalanceCents === null) {
      setError(
        "Please enter the money you have now as a number, like 250 (or -50 if overdrawn).",
      );
      return;
    }

    setSaving(true);
    try {
      const result = await updateOpeningBalance({ openingBalanceCents });
      if (!result.ok) {
        // Server rejected it — keep what's on screen so they can fix and retry.
        setError(result.error);
        setSaving(false);
        return;
      }
      // Normalise the field to the saved whole-cents value, so what's shown matches what's stored.
      setOpeningBalance(centsToEditableDollars(openingBalanceCents));
      setSaved(true);
      setSaving(false);
      // Move focus to the confirmation so a screen-reader user lands on the result (a11y).
      requestAnimationFrame(() => statusRef.current?.focus());
    } catch {
      // A real failure (e.g. a dropped connection) — give a next step, keep what was typed.
      setError(
        "Something went wrong saving that. Your amount is still here — please try again.",
      );
      setSaving(false);
    }
  }

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 4, sm: 6 } }}>
      <Stack spacing={1} sx={{ mb: 4 }}>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
          Settings
        </Typography>
        <Typography color="text.secondary">
          Adjust your budget basics. Changes save right away and update your dashboard.
        </Typography>
      </Stack>

      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Stack spacing={5}>
          {/* Opening balance — the only setting for now; room for more below later. */}
          <Stack spacing={2} component="section" aria-labelledby="section-opening-balance">
            <Typography id="section-opening-balance" variant="h6" component="h2">
              Money on hand
            </Typography>
            <TextField
              label="Money on hand"
              value={openingBalance}
              onChange={(e) => {
                setOpeningBalance(e.target.value);
                setSaved(false);
              }}
              inputMode="decimal"
              placeholder="0.00"
              helperText="What&rsquo;s in your account today &mdash; check your bank app or wallet. If you&rsquo;re overdrawn, put a minus sign first, like -50. Leave blank for nothing."
              fullWidth
              slotProps={{
                input: {
                  startAdornment: <InputAdornment position="start">$</InputAdornment>,
                },
              }}
            />
            {/* FR-37 AC1: the same one-line explainer of how this number changes safe-to-spend. */}
            <WhatChanges>
              Your starting point. Safe-to-spend begins from the money you have now, then adds
              income that&rsquo;s arrived and subtracts what you&rsquo;ve spent.
            </WhatChanges>
          </Stack>

          {error && (
            <Alert severity="error" role="alert">
              {error}
            </Alert>
          )}
          {saved && (
            <Alert severity="success" role="status" ref={statusRef} tabIndex={-1}>
              Saved. Your dashboard now uses this amount.
            </Alert>
          )}

          <Button
            type="submit"
            variant="contained"
            size="large"
            disableElevation
            disabled={saving}
          >
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </Stack>
      </Box>
    </Container>
  );
}
