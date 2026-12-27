// ONE-TIME SETUP for the real household on the hosted Supabase.
//
// Creates both accounts, the household and both profiles. It refuses to run
// if a household already exists, so it can't create a second one.
//
// Run it with a settings file that holds the HOSTED url and secret key:
//   node --env-file=.env.hosted.local scripts/setup-household.ts
//
// Names and emails are typed in when it runs, so they never end up in code.
// Each partner gets a random temporary password, shown once. Each partner
// should sign in and change it right away at /account/password.
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { createAdminClient } from "./lib/admin-client.ts";
import { createHousehold, householdExists } from "./lib/household.ts";

const rl = createInterface({ input: stdin, output: stdout });

async function ask(question: string) {
  for (;;) {
    const answer = (await rl.question(question)).trim();
    if (answer) return answer;
  }
}

const admin = createAdminClient();
console.log(`Supabase: ${process.env.NEXT_PUBLIC_SUPABASE_URL}`);

if (await householdExists(admin)) {
  console.log("A household already exists. Nothing was changed.");
  rl.close();
  process.exit(1);
}

const householdName = await ask("Household name: ");
const members = [];
for (const label of ["First partner", "Second partner"]) {
  const displayName = await ask(`${label}, display name: `);
  const email = await ask(`${label}, email: `);
  members.push({ displayName, email });
}

const confirm = await ask(
  `Create "${householdName}" with ${members.map((m) => m.email).join(" and ")}? (yes/no) `,
);
rl.close();
if (confirm.toLowerCase() !== "yes") {
  console.log("Cancelled. Nothing was changed.");
  process.exit(1);
}

const household = await createHousehold(admin, householdName, members);

console.log("\nDone. Temporary passwords (shown only once):");
for (const m of household.members) {
  console.log(`  ${m.email}  ${m.password}`);
}
console.log("Each person should sign in and change their password at /account/password.");
