// The login screen: a welcome message and a "Continue with Google" button.
//
// This is a SERVER component so it can read the `?error=auth` flag that the
// auth callback sets when sign-in fails (see src/app/auth/callback/route.ts)
// and show a plain "please try again" message. The interactive button lives in
// its own client component (./GoogleSignInButton).

import { Alert, Box, Container, Stack, Typography } from "@mui/material";
import GoogleSignInButton from "./GoogleSignInButton";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  // The callback redirects here with ?error=auth when a sign-in is cancelled or fails.
  const { error } = await searchParams;
  const signInFailed = error === "auth";

  return (
    <Container maxWidth="sm">
      <Box
        sx={{
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          px: 2,
        }}
      >
        <Stack spacing={3} sx={{ alignItems: "center", textAlign: "center" }}>
          <Typography variant="h4" component="h1">
            Welcome to ADHD Budget
          </Typography>
          <Typography color="text.secondary">
            A calmer way to manage your money. Sign in to get started.
          </Typography>

          {/* FR-1 AC5: a plain, blame-free message when sign-in didn't complete. */}
          {signInFailed && (
            <Alert severity="error" role="alert" sx={{ width: "100%" }}>
              That sign-in didn&rsquo;t go through — please try again.
            </Alert>
          )}

          {/* FR-1 AC2: prepare the user for the unfamiliar supabase.co address they'll
              see on Google's screen, so the random-looking prefix doesn't read as a scam.
              Placed above the button so it's read before the Google screen opens. */}
          <Typography color="text.secondary" variant="body2">
            When you continue, Google will show a web address like{" "}
            <Box component="code" sx={{ fontFamily: "monospace" }}>
              a1b2c3.supabase.co
            </Box>
            . The jumble of letters looks odd but it&rsquo;s normal — that&rsquo;s just the
            secure service that signs you in, not a fake site.
          </Typography>

          <GoogleSignInButton />

          {/* FR-1 AC3: the one disclaimer a budgeting app should always carry. */}
          <Typography color="text.secondary" variant="caption">
            A budgeting tool — not financial advice.
          </Typography>
        </Stack>
      </Box>
    </Container>
  );
}
