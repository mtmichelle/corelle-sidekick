import { describe, expect, it } from "vitest";
import { getSupabaseEnv } from "../lib/supabase/env";

// Checks that the local Supabase is running and that .env.local points at it.
// Needs `npm run db:start` first.
describe("local Supabase", () => {
  it("answers on the API address from .env.local", async () => {
    const { url, publishableKey } = getSupabaseEnv();

    let response: Response;
    try {
      response = await fetch(`${url}/auth/v1/health`, {
        headers: { apikey: publishableKey },
      });
    } catch {
      throw new Error(
        `Could not reach Supabase at ${url}. Is it running? Try \`npm run db:start\`.`,
      );
    }

    expect(response.status).toBe(200);
  });
});
