import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type HouseholdView = {
  me: { id: string; displayName: string; timezone: string };
  partner: { id: string; displayName: string } | null;
  householdName: string;
};

// Returns the signed-in user's id, or sends them to /login.
// getClaims verifies the session token; never trust getSession on the server.
export async function requireUserId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");
  return { supabase, userId };
}

// Everything the home page needs about "us". All reads go through RLS as the
// signed-in user, so this can only ever return their own household.
export async function getHouseholdView(): Promise<HouseholdView> {
  const { supabase, userId } = await requireUserId();

  const [{ data: households }, { data: profiles }] = await Promise.all([
    supabase.from("households").select("name"),
    supabase.from("profiles").select("id, display_name, timezone"),
  ]);

  const mine = profiles?.find((p) => p.id === userId);
  if (!mine || !households?.[0]) {
    // Signed in, but the account has no household: it was never set up, or
    // (locally) the database was reset after signing in. Don't guess; ask
    // them to sign in again.
    redirect("/login?account=missing");
  }
  const other = profiles?.find((p) => p.id !== userId);

  return {
    me: { id: mine.id, displayName: mine.display_name, timezone: mine.timezone },
    partner: other ? { id: other.id, displayName: other.display_name } : null,
    householdName: households[0].name,
  };
}
