import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "../lib/database.types";
import { deleteHousehold, type CreatedHousehold } from "../scripts/lib/household.ts";
import { admin, anonClient, makeTestHousehold, signedInClient } from "./helpers";

// Invented partners Jordan and Casey share a household; Riley is a stranger in
// another one. Every check goes through the API, signed in as that person.
type Client = SupabaseClient<Database>;

let ours: CreatedHousehold;
let theirs: CreatedHousehold;
let jordan: Client;
let casey: Client;
let riley: Client;
let jordanId: string;
let caseyId: string;

// Contacts and items created by the people themselves in beforeAll.
const ids = {
  jordanPrivateContact: "",
  jordanSharedContact: "",
  caseyPrivateContact: "",
  caseyMemberContact: "", // automatic contact standing for Casey (owned by Casey)
  jordanMemberContact: "", // automatic contact standing for Jordan (owned by Jordan)
  rileyContact: "",
  jordanPrivateNoteOnShared: "",
  jordanSharedNoteOnShared: "",
  jordanSharedNoteOnPrivate: "",
  caseyPrivateNoteOnShared: "",
  caseySharedNoteOnShared: "",
  jordanPrivateGiftOnShared: "",
  jordanSharedGiftOnShared: "",
  dateOnShared: "",
  dateOnPrivate: "",
};

function must<R extends { data: unknown; error: unknown }>(result: R): NonNullable<R["data"]> {
  if (result.error || result.data === null) {
    throw new Error(`Test setup failed: ${JSON.stringify(result.error)}`);
  }
  return result.data as NonNullable<R["data"]>;
}

async function addContact(client: Client, name: string, visibility: "private" | "shared") {
  return must(
    await client.from("contacts").insert({ name, visibility }).select("id").single(),
  ).id;
}

async function addNote(
  client: Client,
  contactId: string,
  body: string,
  visibility: "private" | "shared",
) {
  return must(
    await client
      .from("notes")
      .insert({ contact_id: contactId, body, visibility })
      .select("id")
      .single(),
  ).id;
}

async function addGift(
  client: Client,
  contactId: string,
  idea: string,
  visibility: "private" | "shared",
) {
  return must(
    await client
      .from("gift_ideas")
      .insert({ contact_id: contactId, idea, visibility })
      .select("id")
      .single(),
  ).id;
}

async function addDate(client: Client, contactId: string) {
  return must(
    await client
      .from("important_dates")
      .insert({ contact_id: contactId, kind: "birthday", month: 3, day: 14 })
      .select("id")
      .single(),
  ).id;
}

const idList = (rows: { id: string }[] | null) => (rows ?? []).map((r) => r.id);

beforeAll(async () => {
  ours = await makeTestHousehold("People test", ["Jordan", "Casey"]);
  theirs = await makeTestHousehold("People stranger", ["Riley"]);
  [jordanId, caseyId] = ours.members.map((m) => m.userId);
  jordan = await signedInClient(ours.members[0].email, ours.members[0].password);
  casey = await signedInClient(ours.members[1].email, ours.members[1].password);
  riley = await signedInClient(theirs.members[0].email, theirs.members[0].password);

  const auto = must(
    await admin
      .from("contacts")
      .select("id, represents_user_id")
      .in("represents_user_id", [jordanId, caseyId, theirs.members[0].userId]),
  );
  ids.caseyMemberContact = auto.find((c) => c.represents_user_id === caseyId)!.id;
  ids.jordanMemberContact = auto.find((c) => c.represents_user_id === jordanId)!.id;
  ids.rileyContact = auto.find((c) => c.represents_user_id === theirs.members[0].userId)!.id;

  ids.jordanPrivateContact = await addContact(jordan, "Pat (private to Jordan)", "private");
  ids.jordanSharedContact = await addContact(jordan, "Robin (shared)", "shared");
  ids.caseyPrivateContact = await addContact(casey, "Drew (private to Casey)", "private");

  ids.jordanPrivateNoteOnShared = await addNote(jordan, ids.jordanSharedContact, "J private", "private");
  ids.jordanSharedNoteOnShared = await addNote(jordan, ids.jordanSharedContact, "J shared", "shared");
  ids.jordanSharedNoteOnPrivate = await addNote(jordan, ids.jordanPrivateContact, "J shared on private", "shared");
  ids.caseyPrivateNoteOnShared = await addNote(casey, ids.jordanSharedContact, "C private", "private");
  ids.caseySharedNoteOnShared = await addNote(casey, ids.jordanSharedContact, "C shared", "shared");

  ids.jordanPrivateGiftOnShared = await addGift(jordan, ids.jordanSharedContact, "Scarf", "private");
  ids.jordanSharedGiftOnShared = await addGift(jordan, ids.jordanSharedContact, "Book", "shared");

  ids.dateOnShared = await addDate(jordan, ids.jordanSharedContact);
  ids.dateOnPrivate = await addDate(jordan, ids.jordanPrivateContact);
});

afterAll(async () => {
  if (ours) await deleteHousehold(admin, ours);
  if (theirs) await deleteHousehold(admin, theirs);
});

describe("contacts: who sees what", () => {
  it("each household member gets a shared contact of their own, automatically", async () => {
    const { data } = await jordan
      .from("contacts")
      .select("id, visibility, represents_user_id")
      .not("represents_user_id", "is", null);
    expect(data?.map((c) => c.represents_user_id).sort()).toEqual([jordanId, caseyId].sort());
    expect(data?.every((c) => c.visibility === "shared")).toBe(true);
  });

  it("Jordan sees his private and shared contacts and both member contacts", async () => {
    const { data } = await jordan.from("contacts").select("id");
    expect(idList(data).sort()).toEqual(
      [
        ids.jordanPrivateContact,
        ids.jordanSharedContact,
        ids.caseyMemberContact,
        ids.jordanMemberContact,
      ].sort(),
    );
  });

  it("Casey sees Jordan's shared contact but not his private one", async () => {
    const { data } = await casey.from("contacts").select("id");
    const seen = idList(data);
    expect(seen).toContain(ids.jordanSharedContact);
    expect(seen).toContain(ids.caseyPrivateContact);
    expect(seen).not.toContain(ids.jordanPrivateContact);
  });

  it("asking for a private contact by id returns nothing and no error", async () => {
    const { data, error } = await casey.from("contacts").select("id").eq("id", ids.jordanPrivateContact);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("the stranger sees only their own member contact", async () => {
    const { data } = await riley.from("contacts").select("id");
    expect(idList(data)).toEqual([ids.rileyContact]);
  });

  it("a signed-out visitor sees no contacts, dates, notes or gift ideas", async () => {
    const anon = anonClient();
    for (const table of ["contacts", "important_dates", "notes", "gift_ideas"] as const) {
      const { data } = await anon.from(table).select("id");
      expect(data ?? [], table).toEqual([]);
    }
  });

  it("counts only include what you can see", async () => {
    const { count } = await casey
      .from("contacts")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", jordanId);
    // Jordan owns: private contact, shared contact, his own member contact.
    // Casey can see only the last two.
    expect(count).toBe(2);
  });
});

describe("contacts: who can change what", () => {
  it("Casey can edit the details of Jordan's shared contact", async () => {
    const { data, error } = await casey
      .from("contacts")
      .update({ phone: "555-0100" })
      .eq("id", ids.jordanSharedContact)
      .select("phone");
    expect(error).toBeNull();
    expect(data).toEqual([{ phone: "555-0100" }]);
  });

  it("Casey cannot edit Jordan's private contact (nothing happens)", async () => {
    const { data } = await casey
      .from("contacts")
      .update({ name: "Changed" })
      .eq("id", ids.jordanPrivateContact)
      .select("id");
    expect(data ?? []).toEqual([]);
    const check = must(await admin.from("contacts").select("name").eq("id", ids.jordanPrivateContact).single());
    expect(check.name).toBe("Pat (private to Jordan)");
  });

  it("only the owner can change a contact's visibility", async () => {
    const byCasey = await casey
      .from("contacts")
      .update({ visibility: "private" })
      .eq("id", ids.jordanSharedContact);
    expect(byCasey.error).not.toBeNull();

    const byJordan = await jordan
      .from("contacts")
      .update({ visibility: "shared" })
      .eq("id", ids.jordanPrivateContact)
      .select("visibility");
    expect(byJordan.error).toBeNull();
    // Put it back for the other tests.
    await jordan.from("contacts").update({ visibility: "private" }).eq("id", ids.jordanPrivateContact);
  });

  it("member contacts can't be made private, even by the member", async () => {
    const { error } = await casey
      .from("contacts")
      .update({ visibility: "private" })
      .eq("id", ids.caseyMemberContact);
    expect(error).not.toBeNull();
  });

  it("nobody can set the owner, household or member link themselves", async () => {
    const owner = await casey
      .from("contacts")
      // owner_id is not writable: the database refuses it
      .insert({ name: "Spoof", visibility: "private", owner_id: jordanId });
    expect(owner.error).not.toBeNull();

    const household = await riley
      .from("contacts")
      // household_id is not writable
      .insert({ name: "Spoof", visibility: "private", household_id: ours.householdId });
    expect(household.error).not.toBeNull();

    const represents = await casey
      .from("contacts")
      // represents_user_id is not writable
      .insert({ name: "Spoof", visibility: "shared", represents_user_id: jordanId });
    expect(represents.error).not.toBeNull();
  });

  it("contacts can't be deleted directly, only through delete_contact", async () => {
    await jordan.from("contacts").delete().eq("id", ids.jordanPrivateContact);
    const still = await admin.from("contacts").select("id").eq("id", ids.jordanPrivateContact);
    expect(still.data).toHaveLength(1);
  });
});

describe("important dates", () => {
  it("follow their contact: Casey sees dates on the shared contact only", async () => {
    const { data } = await casey.from("important_dates").select("id");
    const seen = idList(data);
    expect(seen).toContain(ids.dateOnShared);
    expect(seen).not.toContain(ids.dateOnPrivate);
  });

  it("are stored as plain month, day and optional year", async () => {
    const { data } = await jordan
      .from("important_dates")
      .select("month, day, year")
      .eq("id", ids.dateOnShared)
      .single();
    expect(data).toEqual({ month: 3, day: 14, year: null });
  });

  it("Casey can add and edit dates on a shared contact", async () => {
    const added = await casey
      .from("important_dates")
      .insert({ contact_id: ids.jordanSharedContact, kind: "anniversary", month: 6, day: 1 })
      .select("id")
      .single();
    expect(added.error).toBeNull();
    const edited = await casey
      .from("important_dates")
      .update({ day: 2 })
      .eq("id", added.data!.id)
      .select("day");
    expect(edited.data).toEqual([{ day: 2 }]);
  });

  it("reject dates that don't exist, and allow Feb 29 only without a year or in a leap year", async () => {
    const insert = (month: number, day: number, year?: number) =>
      jordan
        .from("important_dates")
        .insert({ contact_id: ids.jordanSharedContact, kind: "other", month, day, year });
    expect((await insert(2, 30)).error).not.toBeNull();
    expect((await insert(4, 31)).error).not.toBeNull();
    expect((await insert(2, 29, 2023)).error).not.toBeNull();
    expect((await insert(2, 29)).error).toBeNull();
    expect((await insert(2, 29, 2024)).error).toBeNull();
  });
});

describe("notes", () => {
  it("Casey sees Jordan's shared notes on a shared contact, nothing else of his", async () => {
    const { data } = await casey.from("notes").select("id");
    const seen = idList(data);
    expect(seen).toContain(ids.jordanSharedNoteOnShared);
    expect(seen).not.toContain(ids.jordanPrivateNoteOnShared);
    // Shared note, but on a private contact: hidden too.
    expect(seen).not.toContain(ids.jordanSharedNoteOnPrivate);
  });

  it("Jordan doesn't see Casey's private note on his own shared contact", async () => {
    const { data } = await jordan.from("notes").select("id").eq("contact_id", ids.jordanSharedContact);
    const seen = idList(data);
    expect(seen).toContain(ids.caseySharedNoteOnShared);
    expect(seen).not.toContain(ids.caseyPrivateNoteOnShared);
  });

  it("note counts on a contact exclude the other partner's private notes", async () => {
    const { count } = await casey
      .from("notes")
      .select("id", { count: "exact", head: true })
      .eq("contact_id", ids.jordanSharedContact);
    // Visible to Casey: Jordan's shared note, Casey's private and shared notes.
    expect(count).toBe(3);
  });

  it("only the author can edit, delete or change the visibility of a note", async () => {
    const edit = await casey
      .from("notes")
      .update({ body: "Changed by Casey" })
      .eq("id", ids.jordanSharedNoteOnShared)
      .select("id");
    expect(edit.data ?? []).toEqual([]);

    await casey.from("notes").delete().eq("id", ids.jordanSharedNoteOnShared);
    const still = must(await admin.from("notes").select("body").eq("id", ids.jordanSharedNoteOnShared).single());
    expect(still.body).toBe("J shared");

    const vis = await jordan
      .from("notes")
      .update({ visibility: "shared" })
      .eq("id", ids.caseyPrivateNoteOnShared)
      .select("id");
    expect(vis.data ?? []).toEqual([]);
  });

  it("new notes are private unless chosen otherwise", async () => {
    const { data } = await jordan
      .from("notes")
      .insert({ contact_id: ids.jordanSharedContact, body: "Default check" })
      .select("visibility")
      .single();
    expect(data?.visibility).toBe("private");
  });
});

describe("attaching to a contact you can't see", () => {
  // The error must be identical whether the contact is someone else's
  // private contact or doesn't exist at all.
  const attempts = [
    ["note", (c: Client, contactId: string) => c.from("notes").insert({ contact_id: contactId, body: "x" })],
    [
      "gift idea",
      (c: Client, contactId: string) =>
        c.from("gift_ideas").insert({ contact_id: contactId, idea: "x", visibility: "private" }),
    ],
    [
      "date",
      (c: Client, contactId: string) =>
        c.from("important_dates").insert({ contact_id: contactId, kind: "birthday", month: 1, day: 1 }),
    ],
  ] as const;

  it.each(attempts)("adding a %s fails with the same error as for a missing contact", async (_label, attempt) => {
    const hidden = await attempt(casey, ids.jordanPrivateContact);
    const missing = await attempt(casey, randomUUID());
    expect(hidden.error).not.toBeNull();
    expect({ code: hidden.error?.code, message: hidden.error?.message }).toEqual({
      code: missing.error?.code,
      message: missing.error?.message,
    });
    expect({ details: hidden.error?.details, hint: hidden.error?.hint }).toEqual({
      details: missing.error?.details,
      hint: missing.error?.hint,
    });
  });

  it("the stranger can't attach anything to our contacts", async () => {
    const { error } = await riley.from("notes").insert({ contact_id: ids.jordanSharedContact, body: "x" });
    expect(error?.message).toBe("Contact not found");
  });
});

describe("gift ideas", () => {
  it("Casey sees Jordan's shared gift idea but not his private one", async () => {
    const { data } = await casey.from("gift_ideas").select("id");
    const seen = idList(data);
    expect(seen).toContain(ids.jordanSharedGiftOnShared);
    expect(seen).not.toContain(ids.jordanPrivateGiftOnShared);
  });

  it("must have a visibility chosen when added", async () => {
    const { error } = await jordan
      .from("gift_ideas")
      // @ts-expect-error visibility is required
      .insert({ contact_id: ids.jordanSharedContact, idea: "No choice" });
    expect(error).not.toBeNull();
  });

  it("links must be web addresses", async () => {
    const bad = await jordan.from("gift_ideas").insert({
      contact_id: ids.jordanSharedContact,
      idea: "Bad link",
      link: "javascript:alert(1)",
      visibility: "private",
    });
    expect(bad.error).not.toBeNull();
  });

  it("gift ideas for your partner are always private and invisible to them", async () => {
    const shared = await jordan
      .from("gift_ideas")
      .insert({ contact_id: ids.caseyMemberContact, idea: "Surprise", visibility: "shared" });
    expect(shared.error).not.toBeNull();

    const priv = must(
      await jordan
        .from("gift_ideas")
        .insert({ contact_id: ids.caseyMemberContact, idea: "Surprise", visibility: "private" })
        .select("id")
        .single(),
    );

    const toShared = await jordan.from("gift_ideas").update({ visibility: "shared" }).eq("id", priv.id);
    expect(toShared.error).not.toBeNull();

    const { data } = await casey.from("gift_ideas").select("id").eq("contact_id", ids.caseyMemberContact);
    expect(idList(data)).not.toContain(priv.id);
  });
});

describe("deleting contacts", () => {
  it("only the owner can delete; a hidden contact gives the same error as a missing one", async () => {
    const notOwner = await casey.rpc("delete_contact", { target_id: ids.jordanSharedContact });
    expect(notOwner.error).not.toBeNull();

    const hidden = await casey.rpc("delete_contact", { target_id: ids.jordanPrivateContact });
    const missing = await casey.rpc("delete_contact", { target_id: randomUUID() });
    expect(hidden.error?.message).toBe("Contact not found");
    expect({ code: hidden.error?.code, message: hidden.error?.message }).toEqual({
      code: missing.error?.code,
      message: missing.error?.message,
    });

    const stranger = await riley.rpc("delete_contact", { target_id: ids.jordanSharedContact });
    expect(stranger.error?.message).toBe("Contact not found");
  });

  it("member contacts can't be deleted, by either partner", async () => {
    const byMember = await casey.rpc("delete_contact", { target_id: ids.caseyMemberContact });
    expect(byMember.error?.message).toBe("This contact can't be deleted");
    const byPartner = await jordan.rpc("delete_contact", { target_id: ids.caseyMemberContact });
    expect(byPartner.error).not.toBeNull();
    expect((await admin.from("contacts").select("id").eq("id", ids.caseyMemberContact)).data).toHaveLength(1);
  });

  it("deleting a contact nobody else has items on removes it and everything on it", async () => {
    const contact = await addContact(jordan, "Temp (shared)", "shared");
    const note = await addNote(jordan, contact, "temp", "private");
    const date = await addDate(jordan, contact);

    const result = await jordan.rpc("delete_contact", { target_id: contact });
    expect(result.error).toBeNull();

    expect((await admin.from("contacts").select("id").eq("id", contact)).data).toEqual([]);
    expect((await admin.from("notes").select("id").eq("id", note)).data).toEqual([]);
    expect((await admin.from("important_dates").select("id").eq("id", date)).data).toEqual([]);
  });

  it("if the other partner has items on it, it's handed to them, and the deleter can't tell", async () => {
    // Two shared contacts owned by Jordan. Casey adds a private note to one.
    const plain = await addContact(jordan, "Plain (shared)", "shared");
    const handed = await addContact(jordan, "Handed (shared)", "shared");
    const jordanNote = await addNote(jordan, handed, "Jordan's note", "shared");
    const caseyNote = await addNote(casey, handed, "Casey's secret", "private");
    const date = await addDate(jordan, handed);

    const r1 = await jordan.rpc("delete_contact", { target_id: plain });
    const r2 = await jordan.rpc("delete_contact", { target_id: handed });

    // Jordan gets exactly the same answer both times...
    expect(JSON.stringify({ data: r2.data, error: r2.error, status: r2.status })).toBe(
      JSON.stringify({ data: r1.data, error: r1.error, status: r1.status }),
    );
    // ...and both contacts are gone for him.
    const jordanSees = await jordan.from("contacts").select("id").in("id", [plain, handed]);
    expect(jordanSees.data).toEqual([]);

    // Casey now owns the handed-over contact, privately, with her note and the date.
    const caseySees = must(
      await casey.from("contacts").select("owner_id, visibility").eq("id", handed).single(),
    );
    expect(caseySees).toEqual({ owner_id: caseyId, visibility: "private" });
    expect(idList((await casey.from("notes").select("id").eq("contact_id", handed)).data)).toEqual([caseyNote]);
    expect(idList((await casey.from("important_dates").select("id").eq("contact_id", handed)).data)).toEqual([
      date,
    ]);

    // Jordan's own note on it was removed.
    expect((await admin.from("notes").select("id").eq("id", jordanNote)).data).toEqual([]);
  });
});
