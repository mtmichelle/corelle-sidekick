import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deleteHousehold, type CreatedHousehold } from "../scripts/lib/household.ts";
import { admin, anonClient, makeTestHousehold, signedInClient } from "./helpers";

// Two invented partners (Jordan and Casey) and a stranger (Riley) in a
// different household. Proves through the API what each can and cannot see.
let ours: CreatedHousehold;
let theirs: CreatedHousehold;
let jordan: SupabaseClient;
let casey: SupabaseClient;
let riley: SupabaseClient;

beforeAll(async () => {
  ours = await makeTestHousehold("Test household", ["Jordan", "Casey"]);
  theirs = await makeTestHousehold("Stranger household", ["Riley"]);
  const [j, c] = ours.members;
  jordan = await signedInClient(j.email, j.password);
  casey = await signedInClient(c.email, c.password);
  riley = await signedInClient(theirs.members[0].email, theirs.members[0].password);
});

afterAll(async () => {
  if (ours) await deleteHousehold(admin, ours);
  if (theirs) await deleteHousehold(admin, theirs);
});

const ids = (rows: { id: string }[] | null) => (rows ?? []).map((r) => r.id).sort();

describe("partners see their own household", () => {
  it.each([
    ["Jordan", () => jordan],
    ["Casey", () => casey],
  ])("%s sees exactly our household, both members and both profiles", async (_name, client) => {
    const c = client();
    const households = await c.from("households").select("id");
    expect(ids(households.data)).toEqual([ours.householdId]);

    const members = await c.from("household_members").select("user_id");
    expect((members.data ?? []).map((m) => m.user_id).sort()).toEqual(
      ours.members.map((m) => m.userId).sort(),
    );

    const profiles = await c.from("profiles").select("id");
    expect(ids(profiles.data)).toEqual(ours.members.map((m) => m.userId).sort());
  });

  it("new profiles default to America/Los_Angeles", async () => {
    const { data } = await jordan.from("profiles").select("timezone");
    expect(data?.map((p) => p.timezone)).toEqual([
      "America/Los_Angeles",
      "America/Los_Angeles",
    ]);
  });
});

describe("strangers and signed-out visitors see nothing of ours", () => {
  it("the stranger sees only their own household and profile", async () => {
    const households = await riley.from("households").select("id");
    expect(ids(households.data)).toEqual([theirs.householdId]);

    const profiles = await riley.from("profiles").select("id");
    expect(ids(profiles.data)).toEqual([theirs.members[0].userId]);

    const members = await riley.from("household_members").select("user_id");
    expect(members.data?.map((m) => m.user_id)).toEqual([theirs.members[0].userId]);
  });

  it("asking for our rows by id returns nothing, without an error that hints they exist", async () => {
    const household = await riley.from("households").select("id").eq("id", ours.householdId);
    expect(household.error).toBeNull();
    expect(household.data).toEqual([]);

    const profile = await riley.from("profiles").select("id").eq("id", ours.members[0].userId);
    expect(profile.error).toBeNull();
    expect(profile.data).toEqual([]);
  });

  it("we can't see the stranger's household either", async () => {
    const { data } = await jordan.from("households").select("id").eq("id", theirs.householdId);
    expect(data).toEqual([]);
  });

  it("a signed-out visitor can read none of the tables", async () => {
    const anon = anonClient();
    for (const table of ["households", "household_members", "profiles"] as const) {
      const { data } = await anon.from(table).select("*");
      expect(data ?? [], table).toEqual([]);
    }
  });
});

describe("what partners can change", () => {
  it("each partner can change their own display name", async () => {
    const me = ours.members[0];
    const { data, error } = await jordan
      .from("profiles")
      .update({ display_name: "Jordan R" })
      .eq("id", me.userId)
      .select("display_name");
    expect(error).toBeNull();
    expect(data).toEqual([{ display_name: "Jordan R" }]);
  });

  it("a partner cannot change the other partner's profile", async () => {
    const other = ours.members[1];
    const { data } = await jordan
      .from("profiles")
      .update({ display_name: "Changed by Jordan" })
      .eq("id", other.userId)
      .select("id");
    expect(data ?? []).toEqual([]);

    const check = await admin.from("profiles").select("display_name").eq("id", other.userId).single();
    expect(check.data?.display_name).toBe("Casey");
  });

  it("only display name and timezone can be changed", async () => {
    const { error } = await jordan
      .from("profiles")
      .update({ created_at: "2000-01-01T00:00:00Z" })
      .eq("id", ours.members[0].userId);
    expect(error).not.toBeNull();
  });

  it("a valid timezone is accepted and an unknown one is rejected", async () => {
    const me = ours.members[0].userId;
    const ok = await jordan.from("profiles").update({ timezone: "America/New_York" }).eq("id", me);
    expect(ok.error).toBeNull();

    const bad = await jordan.from("profiles").update({ timezone: "Mars/Olympus" }).eq("id", me);
    expect(bad.error).not.toBeNull();
  });

  it("nobody can add themselves or anyone else to a household", async () => {
    const intoOurs = await riley
      .from("household_members")
      .insert({ household_id: ours.householdId, user_id: theirs.members[0].userId });
    expect(intoOurs.error).not.toBeNull();

    const strangerIntoOurs = await jordan
      .from("household_members")
      .insert({ household_id: ours.householdId, user_id: theirs.members[0].userId });
    expect(strangerIntoOurs.error).not.toBeNull();
  });

  it("partners cannot remove members, create households or create profiles", async () => {
    await jordan.from("household_members").delete().eq("user_id", ours.members[1].userId);
    const still = await admin
      .from("household_members")
      .select("user_id")
      .eq("household_id", ours.householdId);
    expect(still.data).toHaveLength(2);

    const newHousehold = await jordan.from("households").insert({ name: "Another" });
    expect(newHousehold.error).not.toBeNull();

    const newProfile = await jordan
      .from("profiles")
      .insert({ id: ours.members[1].userId, display_name: "X" });
    expect(newProfile.error).not.toBeNull();
  });
});

describe("accounts", () => {
  it("public signup is turned off", async () => {
    const { data, error } = await anonClient().auth.signUp({
      email: `stranger-${Date.now()}@example.test`,
      password: "a-long-enough-password",
    });
    expect(error).not.toBeNull();
    expect(data.user).toBeNull();
  });

  it("changing a password needs the current password", async () => {
    const me = ours.members[1];
    const client = await signedInClient(me.email, me.password);

    const wrong = await client.auth.updateUser({
      password: "brand-new-password-1",
      current_password: "not-my-current-password",
    });
    expect(wrong.error).not.toBeNull();

    const right = await client.auth.updateUser({
      password: "brand-new-password-1",
      current_password: me.password,
    });
    expect(right.error).toBeNull();
    await expect(signedInClient(me.email, "brand-new-password-1")).resolves.toBeTruthy();
  });

  it("a wrong password does not sign in", async () => {
    const { error } = await anonClient().auth.signInWithPassword({
      email: ours.members[0].email,
      password: "not-the-right-password",
    });
    expect(error).not.toBeNull();
  });
});
