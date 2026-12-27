import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../lib/database.types";
import { getSupabaseEnv } from "../lib/supabase/env";
import { createAdminClient } from "../scripts/lib/admin-client.ts";
import {
  createHousehold,
  type CreatedHousehold,
} from "../scripts/lib/household.ts";
import { assertLocalSupabase } from "../scripts/lib/local-only.ts";

assertLocalSupabase();
export const admin = createAdminClient();

// A client with only the publishable key, like a browser that isn't signed in.
export function anonClient() {
  const { url, publishableKey } = getSupabaseEnv();
  return createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// A client signed in as this person, going through the real API and RLS.
export async function signedInClient(email: string, password: string) {
  const client = anonClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Test sign-in failed: ${error.message}`);
  return client;
}

// An invented household with unique emails, so tests never clash with
// each other or with the local seed data.
export async function makeTestHousehold(label: string, names: string[]): Promise<CreatedHousehold> {
  const run = randomUUID().slice(0, 8);
  return createHousehold(
    admin,
    `${label} ${run}`,
    names.map((name) => ({
      displayName: name,
      email: `${name.toLowerCase()}-${run}@example.test`,
    })),
  );
}
