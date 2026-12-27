import { describe, expect, it } from "vitest";
import {
  createHousehold,
  deleteHousehold,
  generatePassword,
  householdExists,
} from "../scripts/lib/household.ts";
import { admin, makeTestHousehold } from "./helpers";

// Tests for the setup code that uses the secret key (it bypasses RLS).
describe("household setup", () => {
  it("creates confirmed accounts that can sign in, with profiles and memberships", async () => {
    const h = await makeTestHousehold("Setup test", ["Morgan", "Quinn"]);
    try {
      expect(h.members).toHaveLength(2);
      for (const m of h.members) {
        const { data } = await admin.auth.admin.getUserById(m.userId);
        expect(data.user?.email_confirmed_at).toBeTruthy();
      }
      const members = await admin
        .from("household_members")
        .select("user_id")
        .eq("household_id", h.householdId);
      expect(members.data).toHaveLength(2);
      expect(await householdExists(admin)).toBe(true);
    } finally {
      await deleteHousehold(admin, h);
    }
  });

  it("cleans up the accounts it made if a later step fails", async () => {
    const email = `taylor-${Date.now()}@example.test`;
    // An empty display name breaks the profiles check, after the accounts exist.
    await expect(
      createHousehold(admin, "Broken", [{ displayName: "", email }]),
    ).rejects.toThrow();

    const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
    expect(data.users.some((u) => u.email === email)).toBe(false);
  });

  it("generates temporary passwords of at least 12 characters", () => {
    const a = generatePassword();
    expect(a.length).toBeGreaterThanOrEqual(12);
    expect(generatePassword()).not.toBe(a);
  });
});
