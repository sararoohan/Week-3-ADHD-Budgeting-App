// The "Continue with Google" button. This is the only part of the login screen
// that needs to run in the browser (it responds to a click), so it's split out
// as its own client component — the rest of the login page stays a server
// component.
//
// When clicked, we ask Supabase to start Google sign-in. Supabase sends the user
// to Google's "choose an account" page, then Google returns them to our callback
// route (see src/app/auth/callback/route.ts), now signed in.

"use client";

import { useState } from "react";
import { Button } from "@mui/material";
import GoogleIcon from "@mui/icons-material/Google";
import { createClient } from "@/lib/supabase/client";

export default function GoogleSignInButton() {
  const [loading, setLoading] = useState(false);

  async function signInWithGoogle() {
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        // Where Google sends the user back after they sign in.
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    // If starting sign-in fails, stop the spinner so the button works again.
    if (error) setLoading(false);
  }

  return (
    <Button
      variant="contained"
      size="large"
      startIcon={<GoogleIcon />}
      onClick={signInWithGoogle}
      disabled={loading}
    >
      {loading ? "Redirecting…" : "Continue with Google"}
    </Button>
  );
}
