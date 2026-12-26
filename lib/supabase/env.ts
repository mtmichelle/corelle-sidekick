// Reads the two public Supabase settings and fails with a clear message if
// either is missing, instead of a confusing error deep inside Supabase.
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Missing Supabase settings. Copy .env.example to .env.local and fill it in (see README).",
    );
  }

  return { url, publishableKey };
}
