// Adds an invented household to the LOCAL database so you can sign in while
// developing. Run by `npm run db:reset` and `npm run db:seed`.
import { createAdminClient } from "./lib/admin-client.ts";
import { createHousehold, householdExists } from "./lib/household.ts";
import { assertLocalSupabase } from "./lib/local-only.ts";

export const LOCAL_PASSWORD = "local-dev-password";

assertLocalSupabase();
const admin = createAdminClient();

if (await householdExists(admin)) {
  console.log("Local household already exists; nothing to do.");
} else {
  await createHousehold(admin, "The Riveras", [
    { displayName: "Alex", email: "alex@example.test", password: LOCAL_PASSWORD },
    { displayName: "Sam", email: "sam@example.test", password: LOCAL_PASSWORD },
  ]);
  console.log("Created local household. Sign in as alex@example.test or sam@example.test");
  console.log(`Password for both: ${LOCAL_PASSWORD}`);
}
