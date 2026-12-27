import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "../database.types";
import { getSupabaseEnv } from "./env";

// Supabase client for code that runs on the server (server components,
// server actions, route handlers). It acts as the signed-in user, read from
// cookies, so every query is still limited by RLS.
export async function createClient() {
  const { url, publishableKey } = getSupabaseEnv();
  const cookieStore = await cookies();
  // Supabase reads the clock (to check token expiry). Tell Next.js this is
  // request-time work so it never runs during prerendering.
  await io();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server components cannot set cookies. That is fine once the
          // session-refresh proxy is added in M1, which sets them instead.
        }
      },
    },
  });
}
