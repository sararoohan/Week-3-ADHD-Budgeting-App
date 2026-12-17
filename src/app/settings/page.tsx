// The /settings route — adjust your budget basics (FR-37 AC3: the opening balance is editable
// later). SERVER component: it checks the wristband and whether setup is done before rendering,
// then loads the stored value, never a browser-supplied one (CLAUDE.md trust boundary).
//   - Not signed in        -> /login
//   - Not set up yet        -> /setup (you need a starting balance before you can edit it)
//   - Signed in and set up  -> show the settings form, prefilled with the current value
//
// RLS scopes the read to the owner; the explicit id filter uses the server-verified user id.

import { redirect } from "next/navigation";
import { Box, Button, Container } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { createClient } from "@/lib/supabase/server";
import SettingsForm from "./SettingsForm";

export default async function SettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarded_at, opening_balance_cents")
    .eq("id", user.id)
    .single();

  // Someone who hasn't finished setup has no opening balance to edit yet — send them to set up.
  if (!profile?.onboarded_at) {
    redirect("/setup");
  }

  return (
    <Container maxWidth="sm">
      <Box sx={{ pt: { xs: 2, sm: 3 }, px: 2 }}>
        <Button
          href="/dashboard"
          size="small"
          color="inherit"
          startIcon={<ArrowBackIcon />}
        >
          Back to dashboard
        </Button>
      </Box>
      <SettingsForm openingBalanceCents={profile.opening_balance_cents ?? 0} />
    </Container>
  );
}
