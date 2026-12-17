"use client";

// Quick-add a purchase (FR-10a) — the fastest thing in the app. One tap opens a small dialog; the
// amount is the only required field; the date defaults to today; a note is optional. On save the
// dashboard's safe-to-spend updates (the server action revalidates it), a confirmation Snackbar
// offers Undo, and a failed save keeps what was typed with a plain Try-again message (AC6).
//
// Dollars are parsed to whole cents here for a snappy feel, but the server action re-validates
// every value before it writes (see ./actions.ts and ./add-purchase.ts).

import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  Snackbar,
  Stack,
  TextField,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { visuallyHidden } from "@mui/utils";
import { dollarsToCents, formatCents } from "@/lib/money";
import { addPurchase, undoPurchase } from "./actions";
import { MAX_NOTE_LEN } from "./add-purchase";

/** The user's local "today" as YYYY-MM-DD, so the date field needs no typing in the common case
 *  (same approach as the setup form). */
function localToday(): string {
  return new Date().toLocaleDateString("en-CA");
}

export default function AddPurchase() {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(localToday);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // The just-added entry, kept so the confirmation Snackbar can offer Undo.
  const [lastAdded, setLastAdded] = useState<{ id: string; amountCents: number } | null>(null);
  const [undoing, setUndoing] = useState(false);

  function openDialog() {
    setError(null);
    setAmount("");
    setNote("");
    setDate(localToday());
    setOpen(true);
  }
  function closeDialog() {
    if (saving) return; // don't yank the dialog out from under an in-flight save
    setOpen(false);
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const amountCents = dollarsToCents(amount);
    if (amountCents === null || amountCents <= 0) {
      setError("Please enter an amount greater than zero, like 12.50.");
      return;
    }
    // A purchase is money already spent, so its date can't be in the future — guard here so the
    // save isn't silently ignored by safe-to-spend (which counts only today-or-earlier spending).
    if (date > localToday()) {
      setError("That date is in the future — pick today or earlier.");
      return;
    }

    setSaving(true);
    try {
      const result = await addPurchase({
        amountCents,
        entryDate: date,
        note: note.trim() === "" ? null : note.trim(),
      });
      if (!result.ok) {
        // Server rejected it — keep everything on screen so they can fix and retry (AC6).
        setError(result.error);
        setSaving(false);
        return;
      }
      setOpen(false);
      setSaving(false);
      setLastAdded({ id: result.id, amountCents });
    } catch {
      // A real failure (e.g. a dropped connection), not a redirect — give a next step, keep input.
      setError("Something went wrong saving that. Your amount is still here — please try again.");
      setSaving(false);
    }
  }

  async function handleUndo() {
    if (!lastAdded) return;
    setUndoing(true);
    try {
      await undoPurchase(lastAdded.id);
    } finally {
      setUndoing(false);
      setLastAdded(null);
    }
  }

  return (
    <>
      <Button
        variant="contained"
        size="large"
        startIcon={<AddIcon />}
        onClick={openDialog}
        disableElevation
        fullWidth
      >
        Add a purchase
      </Button>

      <Dialog
        open={open}
        onClose={closeDialog}
        fullWidth
        maxWidth="xs"
        aria-labelledby="add-purchase-title"
      >
        <Box component="form" onSubmit={handleSave} noValidate>
          <DialogTitle id="add-purchase-title">Add a purchase</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField
                label="Amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                placeholder="0.00"
                required
                autoFocus
                fullWidth
                slotProps={{
                  input: {
                    startAdornment: <InputAdornment position="start">$</InputAdornment>,
                  },
                }}
              />
              <TextField
                label="Date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                fullWidth
                helperText="Defaults to today."
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                label="Note (optional)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Lunch, gas…"
                fullWidth
                slotProps={{ htmlInput: { maxLength: MAX_NOTE_LEN } }}
              />
              {error && (
                <Alert severity="error" role="alert">
                  {error}
                </Alert>
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={closeDialog} color="inherit" disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disableElevation disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Confirmation with Undo. role="status" makes a screen reader announce it politely. The
          announcement also names Undo (visually-hidden text) so assistive-tech users know it's
          there to act on; MUI pauses the auto-hide timer on hover/focus, giving time to reach it.
          The Undo button itself is keyboard-reachable (FR-10a AC5 + the per-ticket a11y check). */}
      <Snackbar
        open={lastAdded !== null}
        autoHideDuration={6000}
        onClose={(_, reason) => {
          if (reason === "clickaway") return;
          setLastAdded(null);
        }}
        message={
          lastAdded ? (
            <>
              Added {formatCents(lastAdded.amountCents)}
              <Box component="span" sx={visuallyHidden}>
                {" "}
                — press Undo to remove it
              </Box>
            </>
          ) : (
            ""
          )
        }
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        slotProps={{ content: { role: "status", "aria-live": "polite" } }}
        action={
          <Button color="secondary" size="small" onClick={handleUndo} disabled={undoing}>
            {undoing ? "Undoing…" : "Undo"}
          </Button>
        }
      />
    </>
  );
}
