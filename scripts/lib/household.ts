import { randomBytes } from "node:crypto";
import type { AdminClient } from "./admin-client.ts";

export type NewMember = {
  displayName: string;
  email: string;
  // If left out, a random temporary password is generated.
  password?: string;
};

export type CreatedMember = {
  userId: string;
  displayName: string;
  email: string;
  password: string;
};

export type CreatedHousehold = {
  householdId: string;
  members: CreatedMember[];
};

// A random password that meets the 12-character minimum with room to spare.
export function generatePassword() {
  return randomBytes(18).toString("base64url");
}

// True if any household exists. Used by the setup script so it can only
// ever create the one household.
export async function householdExists(admin: AdminClient) {
  const { count, error } = await admin
    .from("households")
    .select("id", { count: "exact", head: true });
  if (error) throw new Error(`Could not check households: ${error.message}`);
  return (count ?? 0) > 0;
}

// Creates the accounts, the household, the memberships and the profiles.
// If any step fails, it removes what it already created.
export async function createHousehold(
  admin: AdminClient,
  name: string,
  members: NewMember[],
): Promise<CreatedHousehold> {
  const created: CreatedMember[] = [];
  let householdId: string | undefined;

  try {
    for (const member of members) {
      const password = member.password ?? generatePassword();
      const { data, error } = await admin.auth.admin.createUser({
        email: member.email,
        password,
        email_confirm: true,
      });
      if (error || !data.user) {
        // Supabase's message can include the email address; keep it out.
        throw new Error(`Could not create an account (${error?.code ?? "unknown"})`);
      }
      created.push({
        userId: data.user.id,
        displayName: member.displayName,
        email: member.email,
        password,
      });
    }

    const { data: household, error: householdError } = await admin
      .from("households")
      .insert({ name })
      .select("id")
      .single();
    if (householdError) {
      throw new Error(`Could not create household: ${householdError.message}`);
    }
    const newHouseholdId = household.id;
    householdId = newHouseholdId;

    const { error: profileError } = await admin.from("profiles").insert(
      created.map((m) => ({ id: m.userId, display_name: m.displayName })),
    );
    if (profileError) {
      throw new Error(`Could not create profiles: ${profileError.message}`);
    }

    const { error: memberError } = await admin.from("household_members").insert(
      created.map((m) => ({ household_id: newHouseholdId, user_id: m.userId })),
    );
    if (memberError) {
      throw new Error(`Could not add members: ${memberError.message}`);
    }

    return { householdId: newHouseholdId, members: created };
  } catch (err) {
    await deleteHousehold(admin, {
      householdId,
      members: created,
    });
    throw err;
  }
}

// Removes a household and its accounts. Profiles and memberships go with
// them (on delete cascade). Used for cleanup in tests and after failures.
export async function deleteHousehold(
  admin: AdminClient,
  household: { householdId?: string; members: { userId: string }[] },
) {
  for (const m of household.members) {
    await admin.auth.admin.deleteUser(m.userId);
  }
  if (household.householdId) {
    await admin.from("households").delete().eq("id", household.householdId);
  }
}
