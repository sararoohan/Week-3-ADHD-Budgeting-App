"use client";

// A minimal PEEK of the user's recent purchases, so they can fix one they got wrong (FR-34) or
// remove one they logged by mistake (FR-35). This is NOT the full "where money went" view (FR-12 /
// FR-40) — just the latest few to act on, kept short and calm (one key purpose per screen; the
// dashboard's one main action stays "Add a purchase"). When more exist, a "See all" link points to
// the full Purchases page (FR-40, a placeholder for now).
//
// Edit opens a small dialog pre-filled with the entry's current values; the date stays editable.
// Delete lives on the list row (one tap, right next to the entry) and asks for a quick, specific
// confirmation first (chosen over undo-only because our audience is easily distracted and our Undo
// is transient — ADR-0019; a mis-tapped, unnoticed delete would otherwise be effectively
// unrecoverable). After deleting, an Undo Snackbar is still offered as a second safety net — the
// same confirm-with-Undo feel as adding a purchase.
// Dollars are parsed to whole cents here for a snappy feel, but every server action re-validates
// before it writes (see ./actions.ts and ./add-purchase.ts).

import { Fragment, useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { visuallyHidden } from "@mui/utils";
import { centsToInputValue, dollarsToCents, formatCents } from "@/lib/money";
import { formatCalendarDateFriendly } from "@/lib/dates";
import { deleteEntry, editPurchase, restoreEntry, type DeletedEntry } from "./actions";
import { MAX_NOTE_LEN } from "./add-purchase";
import type { RecentEntry } from "@/data/recent-entries";

/** The user's local "today" as YYYY-MM-DD — a purchase is money already spent, so its date can't
 *  be in the future (matches AddPurchase). */
function localToday(): string {
  return new Date().toLocaleDateString("en-CA");
}

/** A short, screen-reader-friendly name for one entry, e.g. "$12.50 on Fri, Dec 26". */
function describe(entry: RecentEntry): string {
  return `${formatCents(entry.amountCents)} on ${formatCalendarDateFriendly(entry.entryDate)}`;
}

type Toast =
  | { kind: "updated" }
  | { kind: "deleted"; entry: DeletedEntry }
  | { kind: "error"; message: string };

export default function RecentEntries({
  entries,
  hasMore,
}: {
  entries: RecentEntry[];
  hasMore: boolean;
}) {
  // The entry currently being edited (null = dialog closed), plus the dialog's field state.
  const [editing, setEditing] = useState<RecentEntry | null>(null);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // The entry awaiting a delete confirmation (null = no confirm open).
  const [confirming, setConfirming] = useState<RecentEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [toast, setToast] = useState<Toast | null>(null);
  const [undoing, setUndoing] = useState(false);
  const undoButtonRef = useRef<HTMLButtonElement>(null);

  // After a delete, the row that held keyboard focus is gone. Move focus to the Undo button so a
  // keyboard/screen-reader user can reach it without tabbing from the top — and because MUI pauses
  // the Snackbar auto-hide while it has focus, this also gives them effectively unlimited time to
  // undo (a11y: 2.4.3 Focus Order, 2.2.1 Timing). Runs only for the "deleted" toast, which is the
  // only variant that renders an Undo action.
  useEffect(() => {
    if (toast?.kind === "deleted") {
      undoButtonRef.current?.focus();
    }
  }, [toast]);

  function openEdit(entry: RecentEntry) {
    setError(null);
    setEditing(entry);
    setAmount(centsToInputValue(entry.amountCents));
    setDate(entry.entryDate);
    setNote(entry.note ?? "");
  }
  function closeEdit() {
    if (saving) return; // don't yank the dialog out from under an in-flight save
    setEditing(null);
  }

  async function handleSaveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setError(null);

    const amountCents = dollarsToCents(amount);
    if (amountCents === null || amountCents <= 0) {
      setError("Please enter an amount greater than zero, like 12.50.");
      return;
    }
    if (date > localToday()) {
      setError("That date is in the future — pick today or earlier.");
      return;
    }

    setSaving(true);
    try {
      const result = await editPurchase(editing.id, {
        amountCents,
        entryDate: date,
        note: note.trim() === "" ? null : note.trim(),
      });
      if (!result.ok) {
        // Server rejected it — keep everything on screen so they can fix and retry (FR-34 AC4).
        setError(result.error);
        setSaving(false);
        return;
      }
      setEditing(null);
      setSaving(false);
      setToast({ kind: "updated" });
    } catch {
      setError("Something went wrong saving that. Your changes are still here — please try again.");
      setSaving(false);
    }
  }

  function cancelDelete() {
    if (deleting) return;
    setConfirming(null);
  }

  async function confirmDelete() {
    if (!confirming) return;
    setDeleting(true);
    try {
      const result = await deleteEntry(confirming.id);
      if (result.ok) {
        setToast({ kind: "deleted", entry: result.entry });
      } else {
        // A failed delete leaves the entry in place (nothing lost) — tell them so they know to retry.
        setToast({ kind: "error", message: result.error });
      }
    } finally {
      setDeleting(false);
      setConfirming(null);
    }
  }

  async function handleUndo() {
    if (toast?.kind !== "deleted") return;
    const entry = toast.entry;
    setUndoing(true);
    const result = await restoreEntry(entry);
    setUndoing(false);
    if (result.ok) {
      setToast(null);
    } else {
      // Don't silently drop the Undo — tell them it didn't restore so they can re-add it.
      setToast({ kind: "error", message: "We couldn't undo that — please try again." });
    }
  }

  return (
    <Box component="section" aria-labelledby="recent-entries-heading">
      <Typography
        id="recent-entries-heading"
        variant="subtitle1"
        component="h2"
        sx={{ fontWeight: 600, mb: 1 }}
      >
        Recent purchases
      </Typography>

      <List disablePadding sx={{ border: 1, borderColor: "divider", borderRadius: 2 }}>
        {entries.map((entry, index) => (
          // Fragment (not a wrapper <div>) so the <li>s are direct children of the <List>'s <ul> —
          // valid list markup that screen readers announce correctly. The row is a flex layout:
          // the text flexes and truncates (minWidth: 0), the actions never shrink, so they can't
          // overlap the text at any width (the secondaryAction-overlap class of bug, avoided).
          <Fragment key={entry.id}>
            {index > 0 && <Divider component="li" />}
            <ListItem sx={{ py: 1.5, gap: 1, alignItems: "center" }}>
              <Stack spacing={0.25} sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600 }}>{formatCents(entry.amountCents)}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ wordBreak: "break-word" }}>
                  {formatCalendarDateFriendly(entry.entryDate)}
                  {entry.note ? ` · ${entry.note}` : ""}
                </Typography>
              </Stack>
              <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                <IconButton
                  onClick={() => openEdit(entry)}
                  aria-label={`Edit purchase of ${describe(entry)}`}
                >
                  <EditOutlinedIcon fontSize="small" />
                </IconButton>
                <IconButton
                  color="error"
                  onClick={() => setConfirming(entry)}
                  aria-label={`Delete purchase of ${describe(entry)}`}
                >
                  <DeleteOutlinedIcon fontSize="small" />
                </IconButton>
              </Stack>
            </ListItem>
          </Fragment>
        ))}
      </List>

      {/* When there are more than the peek shows, link to the full Purchases page (FR-40). */}
      {hasMore && (
        <Box sx={{ mt: 1, textAlign: "right" }}>
          <Button
            href="/purchases"
            size="small"
            color="inherit"
            endIcon={<ChevronRightIcon />}
          >
            See all purchases
          </Button>
        </Box>
      )}

      {/* Edit dialog — pre-filled with the entry's current values; the date stays editable.
          Single-purpose (Cancel/Save); deleting lives on the list row, not here. */}
      <Dialog
        open={editing !== null}
        onClose={closeEdit}
        fullWidth
        maxWidth="xs"
        aria-labelledby="edit-purchase-title"
      >
        <Box component="form" onSubmit={handleSaveEdit} noValidate>
          {/* The edit dialog does one thing — edit — so its footer carries a single primary action
              (Save) beside Cancel. Deleting lives on the list row instead (one tap, right next to
              the entry), keeping this surface single-purpose for a low-distraction audience. */}
          <DialogTitle id="edit-purchase-title">Edit purchase</DialogTitle>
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
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={closeEdit} color="inherit" disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disableElevation disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Delete confirmation — specific (names the amount and date) so it resists becoming a
          reflexive click, and reassures that Undo follows. Cancel is the default focus so a stray
          Enter/Space never deletes. */}
      <Dialog
        open={confirming !== null}
        onClose={cancelDelete}
        maxWidth="xs"
        aria-labelledby="delete-purchase-title"
        aria-describedby="delete-purchase-desc"
      >
        <DialogTitle id="delete-purchase-title">Delete this purchase?</DialogTitle>
        <DialogContent>
          <DialogContentText id="delete-purchase-desc">
            {confirming
              ? `${formatCents(confirming.amountCents)} from ${formatCalendarDateFriendly(
                  confirming.entryDate,
                )}${confirming.note ? ` · ${confirming.note}` : ""}. You can undo this right after.`
              : ""}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={cancelDelete} color="inherit" autoFocus disabled={deleting}>
            Cancel
          </Button>
          <Button onClick={confirmDelete} variant="contained" color="error" disableElevation disabled={deleting}>
            {deleting ? "Deleting…" : "Delete"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Confirmation. For a delete it also offers Undo (restores the exact entry). role="status"
          announces it politely; the visually-hidden text names Undo so assistive-tech users know
          it's there to act on, and MUI pauses the auto-hide timer on hover/focus. */}
      <Snackbar
        open={toast !== null}
        autoHideDuration={10000}
        onClose={(_, reason) => {
          if (reason === "clickaway") return;
          setToast(null);
        }}
        message={
          toast?.kind === "deleted" ? (
            <>
              Removed {formatCents(toast.entry.amountCents)}
              <Box component="span" sx={visuallyHidden}>
                {" "}
                — press Undo to restore it
              </Box>
            </>
          ) : toast?.kind === "updated" ? (
            "Purchase updated"
          ) : toast?.kind === "error" ? (
            toast.message
          ) : (
            ""
          )
        }
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        slotProps={{
          content: {
            // Errors interrupt (assertive); success/undo stay polite so they don't talk over the user.
            role: toast?.kind === "error" ? "alert" : "status",
            "aria-live": toast?.kind === "error" ? "assertive" : "polite",
          },
        }}
        action={
          toast?.kind === "deleted" ? (
            <Button
              ref={undoButtonRef}
              color="secondary"
              size="small"
              onClick={handleUndo}
              disabled={undoing}
            >
              {undoing ? "Undoing…" : "Undo"}
            </Button>
          ) : undefined
        }
      />
    </Box>
  );
}
