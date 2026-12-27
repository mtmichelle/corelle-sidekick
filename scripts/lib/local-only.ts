// Stops a script from running against anything but the local Supabase.
export function assertLocalSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const host = URL.canParse(url) ? new URL(url).hostname : "";
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new Error(
      `Refusing to run: this is for the local database only, but NEXT_PUBLIC_SUPABASE_URL points at "${host || url}".`,
    );
  }
}
