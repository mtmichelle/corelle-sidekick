// Adds an invented household with a few invented people to the LOCAL
// database, so you can sign in and click around while developing.
// Run by `npm run db:reset` and `npm run db:seed`.
//
// People are added by signing in as Alex and Sam (not with the secret key), so
// the seed goes through the same privacy rules as the app.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../lib/database.types.ts";
import { createAdminClient } from "./lib/admin-client.ts";
import { createHousehold, householdExists } from "./lib/household.ts";
import { assertLocalSupabase } from "./lib/local-only.ts";

export const LOCAL_PASSWORD = "local-dev-password";

assertLocalSupabase();
const admin = createAdminClient();

// Today in the default timezone, as YYYY-MM-DD.
const localToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

async function signIn(email: string) {
  const client = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { error } = await client.auth.signInWithPassword({ email, password: LOCAL_PASSWORD });
  if (error) throw new Error(`Seed sign-in failed: ${error.message}`);
  return client;
}

function check<R extends { data: unknown; error: { message: string } | null }>(
  result: R,
): NonNullable<R["data"]> {
  if (result.error) throw new Error(`Seed failed: ${result.error.message}`);
  return result.data as NonNullable<R["data"]>;
}

if (await householdExists(admin)) {
  console.log("Local household already exists; nothing to do.");
} else {
  const household = await createHousehold(admin, "The Riveras", [
    { displayName: "Alex", email: "alex@example.test", password: LOCAL_PASSWORD },
    { displayName: "Sam", email: "sam@example.test", password: LOCAL_PASSWORD },
  ]);
  const [, samId] = household.members.map((m) => m.userId);

  const alex = await signIn("alex@example.test");
  const sam = await signIn("sam@example.test");

  // Alex: one shared person, one private person.
  const linda = check(
    await alex
      .from("contacts")
      .insert({
        name: "Linda Rivera",
        relationship: "Alex's mom",
        visibility: "shared",
        phone: "555-0142",
        address: "42 Maple Street\nSpringfield, OR 97000",
      })
      .select("id")
      .single(),
  );
  const jamie = check(
    await alex
      .from("contacts")
      .insert({ name: "Jamie Chen", relationship: "Coworker", visibility: "private" })
      .select("id")
      .single(),
  );
  const lindaBirthday = check(
    await alex
      .from("important_dates")
      .insert({ contact_id: linda.id, kind: "birthday", month: 3, day: 14, year: 1958 })
      .select("id")
      .single(),
  );
  check(await alex.from("important_dates").insert({ contact_id: jamie.id, kind: "birthday", month: 9, day: 2 }));
  check(await alex.from("notes").insert({ contact_id: linda.id, body: "Loves gardening and mystery novels.", visibility: "shared" }));
  check(await alex.from("notes").insert({ contact_id: linda.id, body: "Ask Sam about hosting Thanksgiving.", visibility: "private" }));
  check(await alex.from("gift_ideas").insert({ contact_id: linda.id, idea: "Garden kneeler", visibility: "shared" }));

  // A surprise for Sam: private, and Sam can't see it.
  const samContact = check(
    await alex.from("contacts").select("id").eq("represents_user_id", samId).single(),
  );
  check(await alex.from("gift_ideas").insert({ contact_id: samContact.id, idea: "Concert tickets", visibility: "private" }));

  // Sam: one private person, and a private note on Alex's mom.
  const priya = check(
    await sam
      .from("contacts")
      .insert({ name: "Priya Patel", relationship: "College friend", visibility: "private" })
      .select("id")
      .single(),
  );
  check(await sam.from("important_dates").insert({ contact_id: priya.id, kind: "birthday", month: 2, day: 29 }));
  check(await sam.from("notes").insert({ contact_id: linda.id, body: "Planning a surprise visit in spring.", visibility: "private" }));

  // Plans (M3). Holidays are left for you to set up, so the "Set up holidays"
  // screen shows. Tasks are created by generation, using each person's today.
  const birthdayTemplate = check(await alex.from("templates").select("id").eq("name", "Birthday").single());
  check(
    await alex.from("occasions").insert({
      kind: "date",
      title: "Linda's birthday",
      important_date_id: lindaBirthday.id,
      template_id: birthdayTemplate.id,
      visibility: "shared",
    }),
  );
  check(
    await alex.from("tasks").insert({ title: "Book the restaurant for date night", due_date: localToday(), visibility: "private" }),
  );
  check(await alex.rpc("generate_tasks"));

  console.log("Created local household. Sign in as alex@example.test or sam@example.test");
  console.log(`Password for both: ${LOCAL_PASSWORD}`);
}
