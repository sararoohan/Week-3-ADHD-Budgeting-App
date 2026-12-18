// The /purchases route — PLACEHOLDER for the full Purchases list (FR-40, "See all my spending
// entries"). It exists now only so the dashboard's "See all →" peek link has a real destination to
// wire against; FR-40 replaces this body with the full, filterable activity list. Kept deliberately
// minimal and clearly labelled as coming soon so nothing half-built ships as if it were finished.
//
// SERVER component with the same guards as the dashboard (CLAUDE.md trust boundary):
//   - Not signed in        -> /login
//   - Not set up yet       -> /setup
//   - Signed in and set up  -> the placeholder, with a way back to the dashboard

import { redirect } from "next/navigation";
import { Box, Button, Container, Stack, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { createClient } from "@/lib/supabase/server";

export default async function PurchasesPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarded_at")
    .eq("id", user.id)
    .single();
  if (!profile?.onboarded_at) {
    redirect("/setup");
  }

  return (
    <Container maxWidth="sm">
      <Box sx={{ pt: { xs: 2, sm: 3 }, px: 2 }}>
        <Button href="/dashboard" size="small" color="inherit" startIcon={<ArrowBackIcon />}>
          Back to dashboard
        </Button>
      </Box>
      <Box sx={{ px: 2, py: { xs: 5, sm: 8 } }}>
        <Stack spacing={1.5} sx={{ maxWidth: 420 }}>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
            Your purchases
          </Typography>
          <Typography color="text.secondary">
            The full list of everything you&rsquo;ve logged is coming soon. For now, your most
            recent purchases are on the dashboard, where you can edit or remove any of them.
          </Typography>
        </Stack>
      </Box>
    </Container>
  );
}
