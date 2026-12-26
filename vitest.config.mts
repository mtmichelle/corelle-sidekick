import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

// Load .env.local (if present) so tests can reach the local Supabase.
// Uses Node's built-in loader; values already set in the shell win.
if (existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

export default defineConfig({
  test: {
    environment: "node",
  },
});
