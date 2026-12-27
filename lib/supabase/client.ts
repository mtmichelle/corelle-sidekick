import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "../database.types";
import { getSupabaseEnv } from "./env";

// Supabase client for code that runs in the browser (client components).
// It uses the publishable key, so every query is limited by RLS.
export function createClient() {
  const { url, publishableKey } = getSupabaseEnv();
  return createBrowserClient<Database>(url, publishableKey);
}
