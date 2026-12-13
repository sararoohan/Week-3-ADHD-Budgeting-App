// The /setup route (first-run setup). SERVER component: it checks the wristband and whether
// setup is already done before rendering anything.
//   - Not signed in        -> /login
//   - Already set up        -> /dashboard (don't make a returning user redo setup)
//   - Signed in, not set up -> show the setup form

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SetupForm from "./SetupForm";

export default async function SetupPage() {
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

  if (profile?.onboarded_at) {
    redirect("/dashboard");
  }

  return <SetupForm />;
}
