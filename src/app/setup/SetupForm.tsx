"use client";

// First-run setup form. One calm screen, grouped into three short sections (money on hand,
// income, bills) — in line with the design guidelines (plain language, one clear purpose,
// nothing lost on error: the form keeps everything you typed if a save fails).
//
// Dollars are parsed to whole cents here for a snappy experience, but the server action
// re-validates every value before it writes (see ./actions.ts).

import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Container,
  FormLabel,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import { dollarsToCents } from "@/lib/money";
import { completeSetup, type SetupInput } from "./actions";
import WhatChanges from "./WhatChanges";
import type { Frequency } from "@/domain/money";

type FreqOption = { value: Frequency; label: string };
const INCOME_FREQUENCIES: FreqOption[] = [
  { value: "weekly", label: "Every week" },
  { value: "biweekly", label: "Every 2 weeks" },
  { value: "monthly", label: "Every month" },
];
const BILL_FREQUENCIES: FreqOption[] = [
  { value: "monthly", label: "Every month" },
  { value: "weekly", label: "Every week" },
  { value: "biweekly", label: "Every 2 weeks" },
  { value: "one_time", label: "Just once" },
];

interface BillRow {
  key: string;
  name: string;
  amount: string;
  frequency: Frequency;
  dueDate: string;
}

function newBillRow(dueDate: string): BillRow {
  return {
    key: crypto.randomUUID(),
    name: "",
    amount: "",
    frequency: "monthly",
    dueDate,
  };
}

export default function SetupForm() {
  // Default dates to the user's local "today" (editable) — the common case needs no typing.
  const today = useMemo(() => new Date().toLocaleDateString("en-CA"), []);
  // The user's real IANA time zone, so the server stores it and "today" is computed correctly.
  const timeZone = useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    [],
  );

  const [openingBalance, setOpeningBalance] = useState("");
  const [incomeAmount, setIncomeAmount] = useState("");
  const [incomeFrequency, setIncomeFrequency] = useState<Frequency>("biweekly");
  const [nextPayday, setNextPayday] = useState(today);
  const [bills, setBills] = useState<BillRow[]>([newBillRow(today)]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function updateBill(key: string, patch: Partial<BillRow>) {
    setBills((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }
  function addBill() {
    setBills((rows) => [...rows, newBillRow(today)]);
  }
  function removeBill(key: string) {
    setBills((rows) => rows.filter((row) => row.key !== key));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    // Opening balance: blank counts as $0 (a fine way to start). Negative is allowed — an
    // overdrawn start — so the balance reflects reality (ADR-0022).
    const openingBalanceCents =
      openingBalance.trim() === ""
        ? 0
        : dollarsToCents(openingBalance, { allowNegative: true });
    if (openingBalanceCents === null) {
      setError("Please enter the money you have now as a number, like 250 (or -50 if overdrawn).");
      return;
    }

    const incomeCents = dollarsToCents(incomeAmount);
    if (incomeCents === null || incomeCents <= 0) {
      setError("Please enter your income amount as a number greater than zero.");
      return;
    }

    // Keep only bills the user actually filled in (an empty extra row is ignored, not an error).
    const filledBills = bills.filter(
      (bill) => bill.name.trim() !== "" || bill.amount.trim() !== "",
    );
    const billsPayload: SetupInput["bills"] = [];
    for (const bill of filledBills) {
      if (bill.name.trim() === "") {
        setError("Please give each bill a short name, or remove the empty row.");
        return;
      }
      const cents = dollarsToCents(bill.amount);
      if (cents === null || cents <= 0) {
        setError(`Please enter an amount greater than zero for "${bill.name.trim()}".`);
        return;
      }
      billsPayload.push({
        name: bill.name.trim(),
        amountCents: cents,
        frequency: bill.frequency,
        dueDate: bill.dueDate,
      });
    }

    const payload: SetupInput = {
      timeZone,
      openingBalanceCents,
      income: { amountCents: incomeCents, frequency: incomeFrequency, nextPayday },
      bills: billsPayload,
    };

    setSubmitting(true);
    try {
      // On success the action redirects to /dashboard (handled by the framework, not thrown
      // here); it only returns a value if it rejected the input.
      const result = await completeSetup(payload);
      if (result && !result.ok) {
        setError(result.error);
        setSubmitting(false);
      }
    } catch {
      // A real failure (e.g. a dropped connection), not a redirect — give the user a next step
      // instead of a button stuck on "Saving…". Their entries stay on screen.
      setError(
        "Something went wrong saving your setup. Your entries are still here — please try again.",
      );
      setSubmitting(false);
    }
  }

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 4, sm: 6 } }}>
      <Stack spacing={1} sx={{ mb: 4 }}>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
          Let&rsquo;s get you set up
        </Typography>
        <Typography color="text.secondary">
          Three quick things and you&rsquo;re done. Nothing&rsquo;s locked in — adjust anytime.
        </Typography>
        <Typography color="text.secondary" variant="body2">
          No bank linking here — this version never connects to your accounts. You type in the
          amounts yourself, so nothing is ever taken from your bank.
        </Typography>
      </Stack>

      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Stack spacing={5}>
          {/* 1 — Money on hand */}
          <Stack spacing={2} component="section" aria-labelledby="section-money">
            <Typography id="section-money" variant="h6" component="h2">
              Your money right now
            </Typography>
            <TextField
              label="Money on hand"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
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
            {/* FR-37 AC1: explain in one plain sentence how this number changes safe-to-spend. */}
            <WhatChanges>
              Your starting point. Safe-to-spend begins from the money you have now, then adds
              income that&rsquo;s arrived and subtracts what you&rsquo;ve spent.
            </WhatChanges>
          </Stack>

          {/* 2 — Income */}
          <Stack spacing={2} component="section" aria-labelledby="section-income">
            <Typography id="section-income" variant="h6" component="h2">
              Your main income
            </Typography>
            <Typography color="text.secondary" variant="body2">
              Your regular, repeating income — like a paycheck. Just add this one for now; you can
              log other or one-off money (a side gig, a gift, a bonus) anytime after setup.
            </Typography>
            <TextField
              label="Amount each time"
              value={incomeAmount}
              onChange={(e) => setIncomeAmount(e.target.value)}
              inputMode="decimal"
              placeholder="0.00"
              required
              fullWidth
              helperText="From your pay stub or bank app."
              slotProps={{
                input: {
                  startAdornment: <InputAdornment position="start">$</InputAdornment>,
                },
              }}
            />
            <TextField
              select
              label="How often it arrives"
              value={incomeFrequency}
              onChange={(e) => setIncomeFrequency(e.target.value as Frequency)}
              fullWidth
            >
              {INCOME_FREQUENCIES.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Next payday"
              type="date"
              value={nextPayday}
              onChange={(e) => setNextPayday(e.target.value)}
              required
              fullWidth
              helperText="The next day your pay lands."
              slotProps={{ inputLabel: { shrink: true } }}
            />
            {/* FR-3 AC6: one plain sentence on how income changes safe-to-spend. */}
            <WhatChanges>
              This tells the app how much is coming and when, so safe-to-spend knows what
              you&rsquo;ll have before your next pay.
            </WhatChanges>
          </Stack>

          {/* 3 — Bills */}
          <Stack spacing={2} component="section" aria-labelledby="section-bills">
            <Typography id="section-bills" variant="h6" component="h2">
              Your bills
            </Typography>
            <Typography color="text.secondary" variant="body2">
              Add any bills you want to stay ahead of — or skip this for now. You can add bills
              anytime from the Bills screen once you&rsquo;re set up.
            </Typography>

            <Stack spacing={3}>
              {bills.map((bill, index) => (
                <Stack
                  key={bill.key}
                  spacing={2}
                  component="fieldset"
                  aria-labelledby={`bill-${index}-label`}
                  sx={{
                    m: 0,
                    p: 2,
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 2,
                  }}
                >
                  {/* Header row: the group's name and its remove control share one line, so no
                      vertical space is wasted and the remove button never overlaps a field (a
                      narrow-width issue found in the T-9 a11y pass). The name uses MUI's FormLabel
                      (its native group-label styling — body1, text.secondary); aria-labelledby
                      points the fieldset at it so assistive tech names the group without a separate
                      <legend> row. component="span" keeps it a plain referenced label, and the
                      remove button is a sibling, never nested in the label. */}
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <FormLabel id={`bill-${index}-label`} component="span">
                      Bill {index + 1}
                    </FormLabel>
                    {bills.length > 1 && (
                      <Button
                        size="small"
                        color="inherit"
                        onClick={() => removeBill(bill.key)}
                        startIcon={<DeleteIcon fontSize="small" />}
                        aria-label={`Remove bill ${index + 1}`}
                      >
                        Remove
                      </Button>
                    )}
                  </Box>
                  <TextField
                    label="Name"
                    value={bill.name}
                    onChange={(e) => updateBill(bill.key, { name: e.target.value })}
                    placeholder="Rent, phone, electric…"
                    fullWidth
                  />
                  <TextField
                    label="Amount"
                    value={bill.amount}
                    onChange={(e) => updateBill(bill.key, { amount: e.target.value })}
                    inputMode="decimal"
                    placeholder="0.00"
                    fullWidth
                    slotProps={{
                      input: {
                        startAdornment: <InputAdornment position="start">$</InputAdornment>,
                      },
                    }}
                  />
                  <TextField
                    select
                    label="How often"
                    value={bill.frequency}
                    onChange={(e) =>
                      updateBill(bill.key, { frequency: e.target.value as Frequency })
                    }
                    fullWidth
                  >
                    {BILL_FREQUENCIES.map((option) => (
                      <MenuItem key={option.value} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    label="Next due date"
                    type="date"
                    value={bill.dueDate}
                    onChange={(e) => updateBill(bill.key, { dueDate: e.target.value })}
                    fullWidth
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                </Stack>
              ))}
            </Stack>

            <Box>
              <Button startIcon={<AddIcon />} onClick={addBill} variant="text">
                Add another bill
              </Button>
            </Box>
            {/* FR-3 AC6: one plain sentence on how bills change safe-to-spend. */}
            <WhatChanges>
              Each bill gets set aside from safe-to-spend before it&rsquo;s due, so the money&rsquo;s
              there when you need it.
            </WhatChanges>
          </Stack>

          {error && (
            <Alert severity="error" role="alert">
              {error}
            </Alert>
          )}

          <Button
            type="submit"
            variant="contained"
            size="large"
            disableElevation
            disabled={submitting}
          >
            {submitting ? "Saving…" : "Finish setup"}
          </Button>
        </Stack>
      </Box>
    </Container>
  );
}
