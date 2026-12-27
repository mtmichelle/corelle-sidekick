import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import type { Database } from "../lib/database.types";
import { deleteHousehold, type CreatedHousehold } from "../scripts/lib/household.ts";
import { admin, anonClient, makeTestHousehold, signedInClient } from "./helpers";

// Occasions, timelines and task generation (SPEC.md 4.2, 4.3).
// Each test gets its own invented household (Jordan and Casey), so changes
// to templates in one test can't affect another. "Today" is fixed per test
// with generate_tasks_as_of, which only the secret key may call.

type Client = SupabaseClient<Database>;

type World = {
  household: CreatedHousehold;
  jordanId: string;
  caseyId: string;
  jordan: Client;
  casey: Client;
};

const created: CreatedHousehold[] = [];

afterAll(async () => {
  for (const h of created) await deleteHousehold(admin, h);
});

async function world(): Promise<World> {
  const household = await makeTestHousehold("Occasions test", ["Jordan", "Casey"]);
  created.push(household);
  const [j, c] = household.members;
  return {
    household,
    jordanId: j.userId,
    caseyId: c.userId,
    jordan: await signedInClient(j.email, j.password),
    casey: await signedInClient(c.email, c.password),
  };
}

function must<R extends { data: unknown; error: unknown }>(result: R): NonNullable<R["data"]> {
  if (result.error || result.data === null) {
    throw new Error(`Test setup failed: ${JSON.stringify(result.error)}`);
  }
  return result.data as NonNullable<R["data"]>;
}

async function generate(w: World, asOf: string) {
  const { error } = await admin.rpc("generate_tasks_as_of", {
    target_household: w.household.householdId,
    as_of: asOf,
  });
  if (error) throw new Error(`Generation failed: ${error.message}`);
}

async function templateId(client: Client, name: string) {
  return must(await client.from("templates").select("id").eq("name", name).single()).id;
}

async function holidayId(client: Client, title: string) {
  return must(await client.from("occasions").select("id").eq("kind", "holiday").eq("title", title).single()).id;
}

// A person with a date, and an occasion planned on it.
async function planDate(
  client: Client,
  opts: {
    name?: string;
    contactVisibility?: "private" | "shared";
    contactId?: string;
    month: number;
    day: number;
    leap?: "feb28" | "mar1";
    visibility?: "private" | "shared";
  },
) {
  const contactId =
    opts.contactId ??
    must(
      await client
        .from("contacts")
        .insert({ name: opts.name ?? "Robin", visibility: opts.contactVisibility ?? "shared" })
        .select("id")
        .single(),
    ).id;
  const dateId = must(
    await client
      .from("important_dates")
      .insert({
        contact_id: contactId,
        kind: "birthday",
        month: opts.month,
        day: opts.day,
        leap_day_rule: opts.leap ?? "feb28",
      })
      .select("id")
      .single(),
  ).id;
  const occasionId = must(
    await client
      .from("occasions")
      .insert({
        kind: "date",
        title: `${opts.name ?? "Robin"}'s birthday`,
        important_date_id: dateId,
        template_id: await templateId(client, "Birthday"),
        visibility: opts.visibility ?? "shared",
      })
      .select("id")
      .single(),
  ).id;
  return { contactId, dateId, occasionId };
}

type TaskRow = { title: string; due_date: string; do_now: boolean; status: string };

// All tasks of an occasion, read with the secret key, sorted for comparing.
async function tasksOf(occasionId: string): Promise<TaskRow[]> {
  const rows = must(
    await admin
      .from("tasks")
      .select("title, due_date, do_now, status")
      .eq("occasion_id", occasionId)
      .order("due_date")
      .order("title"),
  );
  return rows;
}

const short = (rows: TaskRow[]) => rows.map((t) => `${t.due_date} ${t.title}${t.do_now ? " [do now]" : ""}`);

describe("a birthday", () => {
  it("produces the Birthday template's tasks on the right dates", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, { month: 3, day: 14 });
    await generate(w, "2027-01-01");

    expect(short(await tasksOf(occasionId))).toEqual([
      "2027-02-12 Gift ideas",
      "2027-02-14 Decide the plan",
      "2027-02-28 Buy card",
      "2027-02-28 Buy gift",
      "2027-03-07 Mail card",
      "2027-03-13 Confirm plans, wrap gift",
      "2027-03-14 Call, text or celebrate",
    ]);
  });

  it("only creates tasks due within 90 days, then fills in the rest later", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, { month: 3, day: 14 });

    await generate(w, "2026-12-01"); // 90 days ahead = 2027-03-01
    expect(short(await tasksOf(occasionId))).toEqual([
      "2027-02-12 Gift ideas",
      "2027-02-14 Decide the plan",
      "2027-02-28 Buy card",
      "2027-02-28 Buy gift",
    ]);

    await generate(w, "2027-01-01");
    expect(await tasksOf(occasionId)).toHaveLength(7);
  });

  it("running generation twice creates no duplicates", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, { month: 3, day: 14 });
    await generate(w, "2027-01-01");
    const first = await tasksOf(occasionId);
    await generate(w, "2027-01-01");
    await generate(w, "2027-01-01");
    expect(await tasksOf(occasionId)).toEqual(first);

    const occurrences = must(await admin.from("occurrences").select("id").eq("occasion_id", occasionId));
    expect(occurrences).toHaveLength(1);
  });

  it("doesn't plan an occurrence that has already passed this year", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, { month: 3, day: 14 });
    await generate(w, "2027-03-20");
    // Next one is 2028-03-14; its first step (Feb 13) is beyond 90 days.
    expect(await tasksOf(occasionId)).toEqual([]);
  });
});

describe("added late", () => {
  it("shows steps already past as 'do now' due today, not as overdue tasks", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, { month: 3, day: 14 });
    await generate(w, "2027-03-10");

    expect(short(await tasksOf(occasionId))).toEqual([
      "2027-03-10 Buy card [do now]",
      "2027-03-10 Buy gift [do now]",
      "2027-03-10 Decide the plan [do now]",
      "2027-03-10 Gift ideas [do now]",
      "2027-03-10 Mail card [do now]",
      "2027-03-13 Confirm plans, wrap gift",
      "2027-03-14 Call, text or celebrate",
    ]);
  });
});

describe("date changes", () => {
  it("move unfinished tasks; finished and hand-edited tasks stay put", async () => {
    const w = await world();
    const { occasionId, dateId } = await planDate(w.jordan, { month: 3, day: 14 });
    await generate(w, "2027-01-01");

    const tasks = must(
      await w.jordan.from("tasks").select("id, title").eq("occasion_id", occasionId),
    );
    const byTitle = (title: string) => tasks.find((t) => t.title === title)!.id;
    must(await w.jordan.from("tasks").update({ status: "done" }).eq("id", byTitle("Buy card")).select("id"));
    must(await w.jordan.from("tasks").update({ due_date: "2027-03-01" }).eq("id", byTitle("Mail card")).select("id"));

    must(await w.jordan.from("important_dates").update({ day: 20 }).eq("id", dateId).select("id"));
    await generate(w, "2027-01-02");

    expect(short(await tasksOf(occasionId))).toEqual([
      "2027-02-18 Gift ideas",
      "2027-02-20 Decide the plan",
      "2027-02-28 Buy card", // done: stays
      "2027-03-01 Mail card", // edited by hand: stays
      "2027-03-06 Buy gift",
      "2027-03-19 Confirm plans, wrap gift",
      "2027-03-20 Call, text or celebrate",
    ]);
  });

  it("a date moved into the past drops its unfinished tasks", async () => {
    const w = await world();
    const { occasionId, dateId } = await planDate(w.jordan, { month: 3, day: 14 });
    await generate(w, "2027-03-01");
    must(await w.jordan.from("important_dates").update({ day: 1, month: 2 }).eq("id", dateId).select("id"));
    await generate(w, "2027-03-02");
    expect(await tasksOf(occasionId)).toEqual([]);
  });
});

describe("leap days", () => {
  it("a Feb 29 birthday falls on Feb 28 in other years by default", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, { month: 2, day: 29 });
    await generate(w, "2027-02-01");
    const celebrate = (await tasksOf(occasionId)).find((t) => t.title === "Call, text or celebrate");
    expect(celebrate?.due_date).toBe("2027-02-28");
  });

  it("can fall on Mar 1 instead, chosen per date", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, { month: 2, day: 29, leap: "mar1" });
    await generate(w, "2027-02-01");
    const celebrate = (await tasksOf(occasionId)).find((t) => t.title === "Call, text or celebrate");
    expect(celebrate?.due_date).toBe("2027-03-01");
  });

  it("stays on Feb 29 in a leap year", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, { month: 2, day: 29 });
    await generate(w, "2028-02-01");
    const celebrate = (await tasksOf(occasionId)).find((t) => t.title === "Call, text or celebrate");
    expect(celebrate?.due_date).toBe("2028-02-29");
  });
});

describe("Christmas and other holidays", () => {
  it("lists our usual holidays with each year's date", async () => {
    const w = await world();
    const rows = must(await w.jordan.rpc("holiday_dates", { target_year: 2027 }));
    const dates = Object.fromEntries(rows.map((r) => [r.title, r.suggested_date]));
    expect(dates).toEqual({
      "Valentine's Day": "2027-02-14",
      Easter: "2027-03-28",
      "Mother's Day": "2027-05-09",
      "Father's Day": "2027-06-20",
      Halloween: "2027-10-31",
      Thanksgiving: "2027-11-25",
      "Christmas Eve": "2027-12-24",
      Christmas: "2027-12-25",
      "New Year's Eve": "2027-12-31",
    });
    expect(rows.every((r) => r.in_usual_list && !r.set_up)).toBe(true);

    const later = Object.fromEntries(
      must(await w.jordan.rpc("holiday_dates", { target_year: 2028 })).map((r) => [r.title, r.suggested_date]),
    );
    expect(later.Easter).toBe("2028-04-16");
    expect(later.Thanksgiving).toBe("2028-11-23");
  });

  it("creates no holiday tasks until that year is set up", async () => {
    const w = await world();
    const christmas = await holidayId(w.jordan, "Christmas");
    await generate(w, "2027-12-01");
    expect(await tasksOf(christmas)).toEqual([]);
  });

  it("Christmas produces the Big holiday template's tasks once the year is confirmed", async () => {
    const w = await world();
    const christmas = await holidayId(w.jordan, "Christmas");
    must(
      await w.jordan
        .rpc("set_up_holiday_year", { target_year: 2027, picks: [{ occasion_id: christmas }] })
        .then((r) => ({ ...r, data: r.error ? null : true })),
    );

    await generate(w, "2027-09-01"); // 90 days ahead = 2027-11-30
    expect(short(await tasksOf(christmas))).toEqual(["2027-11-06 Decide the plan", "2027-11-25 Gift ideas"]);

    await generate(w, "2027-10-01");
    expect(short(await tasksOf(christmas))).toEqual([
      "2027-11-06 Decide the plan",
      "2027-11-25 Gift ideas",
      "2027-12-11 Buy card",
      "2027-12-11 Buy gift",
      "2027-12-18 Mail card",
      "2027-12-24 Confirm plans, wrap gift",
      "2027-12-25 Call, text or celebrate",
    ]);

    const years = must(await w.casey.from("holiday_years").select("year"));
    expect(years).toEqual([{ year: 2027 }]);
    const listed = must(await w.casey.rpc("holiday_dates", { target_year: 2027 }));
    expect(listed.find((r) => r.title === "Christmas")?.set_up).toBe(true);
  });

  it("ignores a typed date for a holiday with a rule", async () => {
    const w = await world();
    const christmas = await holidayId(w.jordan, "Christmas");
    await w.jordan.rpc("set_up_holiday_year", {
      target_year: 2027,
      picks: [{ occasion_id: christmas, date: "2027-01-01" }],
    });
    const occ = must(await admin.from("occurrences").select("date").eq("occasion_id", christmas).single());
    expect(occ.date).toBe("2027-12-25");
  });

  it("a holiday without a rule needs a date in that year, typed in", async () => {
    const w = await world();
    const lunar = must(
      await w.jordan
        .from("occasions")
        .insert({
          kind: "holiday",
          title: "Lunar New Year",
          holiday_rule: "manual",
          template_id: await templateId(w.jordan, "Big holiday"),
          visibility: "shared",
        })
        .select("id")
        .single(),
    ).id;

    const listed = must(await w.jordan.rpc("holiday_dates", { target_year: 2027 }));
    expect(listed.find((r) => r.title === "Lunar New Year")?.suggested_date).toBeNull();

    const noDate = await w.jordan.rpc("add_holiday_to_year", { target_id: lunar, target_year: 2027 });
    expect(noDate.error).not.toBeNull();
    const wrongYear = await w.jordan.rpc("add_holiday_to_year", {
      target_id: lunar,
      target_year: 2027,
      typed_date: "2028-01-26",
    });
    expect(wrongYear.error).not.toBeNull();

    const ok = await w.jordan.rpc("add_holiday_to_year", {
      target_id: lunar,
      target_year: 2027,
      typed_date: "2027-02-06",
    });
    expect(ok.error).toBeNull();
    const occ = must(await admin.from("occurrences").select("date").eq("occasion_id", lunar).single());
    expect(occ.date).toBe("2027-02-06");
  });
});

describe("celebrating on a different day", () => {
  // Valentine's Day 2028 is a Monday; we celebrate the Saturday before.
  it("set during holiday setup: tasks count back from the celebration day", async () => {
    const w = await world();
    const valentines = await holidayId(w.jordan, "Valentine's Day");
    const setUp = await w.jordan.rpc("set_up_holiday_year", {
      target_year: 2028,
      picks: [{ occasion_id: valentines, celebrate_on: "2028-02-12" }],
    });
    expect(setUp.error).toBeNull();
    await generate(w, "2028-01-01");

    expect(short(await tasksOf(valentines))).toEqual([
      "2028-01-01 Decide the plan [do now]", // 49 days before Feb 12 had passed
      "2028-01-13 Gift ideas",
      "2028-01-29 Buy card",
      "2028-01-29 Buy gift",
      "2028-02-05 Mail card",
      "2028-02-11 Confirm plans, wrap gift",
      "2028-02-12 Call, text or celebrate",
    ]);

    // The official date is kept; both partners see the celebration day.
    const listed = must(await w.casey.rpc("holiday_dates", { target_year: 2028 }));
    const row = listed.find((r) => r.title === "Valentine's Day");
    expect(row?.suggested_date).toBe("2028-02-14");
    expect(row?.celebrate_on).toBe("2028-02-12");
  });

  it("changed later: unfinished tasks move, finished ones stay; clearing goes back", async () => {
    const w = await world();
    const { occasionId, dateId } = await planDate(w.jordan, { month: 3, day: 14 });
    await generate(w, "2027-01-01");
    const occurrence = must(await admin.from("occurrences").select("id").eq("occasion_id", occasionId).single()).id;
    const giftIdeas = must(
      await w.jordan.from("tasks").select("id").eq("occasion_id", occasionId).eq("title", "Gift ideas").single(),
    ).id;
    must(await w.jordan.from("tasks").update({ status: "done" }).eq("id", giftIdeas).select("id"));

    // Party the Saturday after instead.
    const moved = await admin.rpc("set_celebration_day_as_of", {
      target_occurrence: occurrence,
      celebrate_on: "2027-03-20",
      as_of: "2027-01-02",
    });
    expect(moved.error).toBeNull();
    const titles = (rows: TaskRow[], title: string) => rows.find((t) => t.title === title)?.due_date;
    let rows = await tasksOf(occasionId);
    expect(titles(rows, "Call, text or celebrate")).toBe("2027-03-20");
    expect(titles(rows, "Buy gift")).toBe("2027-03-06");
    expect(titles(rows, "Gift ideas")).toBe("2027-02-12"); // done: stays

    // Correcting the birthday doesn't override a chosen celebration day.
    must(await w.jordan.from("important_dates").update({ day: 15 }).eq("id", dateId).select("id"));
    await generate(w, "2027-01-03");
    expect(titles(await tasksOf(occasionId), "Call, text or celebrate")).toBe("2027-03-20");

    await admin.rpc("set_celebration_day_as_of", {
      target_occurrence: occurrence,
      as_of: "2027-01-04", // no celebrate_on: back to the official date
    });
    // Cleared: back to the (corrected) birthday.
    rows = await tasksOf(occasionId);
    expect(titles(rows, "Call, text or celebrate")).toBe("2027-03-15");
    expect(titles(rows, "Buy gift")).toBe("2027-03-01");
  });

  it("must be within 60 days of the date", async () => {
    const w = await world();
    const christmas = await holidayId(w.jordan, "Christmas");
    const typo = await w.jordan.rpc("set_up_holiday_year", {
      target_year: 2027,
      picks: [{ occasion_id: christmas, celebrate_on: "2027-03-25" }],
    });
    expect(typo.error?.message).toBe("Choose a day within 60 days of the date");
    expect(must(await admin.from("occurrences").select("id").eq("occasion_id", christmas))).toEqual([]);
  });

  it("the other partner can't move a private occasion's day, or learn it exists", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, { name: "Pat", contactVisibility: "private", month: 3, day: 14 });
    await generate(w, "2027-01-01");
    const occurrence = must(await admin.from("occurrences").select("id").eq("occasion_id", occasionId).single()).id;

    const hidden = await w.casey.rpc("set_celebration_day", { target_occurrence: occurrence, celebrate_on: "2027-03-13" });
    const missing = await w.casey.rpc("set_celebration_day", {
      target_occurrence: randomUUID(),
      celebrate_on: "2027-03-13",
    });
    expect(hidden.error?.message).toBe("Occasion not found");
    expect(hidden.error?.message).toBe(missing.error?.message);
    const stored = must(await admin.from("occurrences").select("celebrate_on").eq("id", occurrence).single());
    expect(stored.celebrate_on).toBeNull();

    // Jordan can; the setter generates with the real "today", so just check it saved.
    expect((await w.jordan.rpc("set_celebration_day", { target_occurrence: occurrence, celebrate_on: "2027-03-13" })).error).toBeNull();
  });
});

describe("adjusting steps", () => {
  it("each holiday can change days, rename or turn off steps", async () => {
    const w = await world();
    const valentines = await holidayId(w.jordan, "Valentine's Day");
    const steps = must(
      await w.jordan
        .from("template_steps")
        .select("id, title")
        .eq("template_id", await templateId(w.jordan, "Big holiday")),
    );
    const step = (title: string) => steps.find((s) => s.title === title)!.id;
    must(
      await w.jordan
        .from("occasion_steps")
        .insert([
          { occasion_id: valentines, template_step_id: step("Decide the plan"), offset_days: 14 },
          { occasion_id: valentines, template_step_id: step("Buy card"), enabled: false },
          { occasion_id: valentines, template_step_id: step("Mail card"), enabled: false },
          { occasion_id: valentines, template_step_id: step("Call, text or celebrate"), title: "Dinner out" },
          // Leave out fields per row; let the database fill its defaults.
        ], { defaultToNull: false })
        .select("occasion_id"),
    );
    await w.jordan.rpc("set_up_holiday_year", { target_year: 2027, picks: [{ occasion_id: valentines }] });
    await generate(w, "2027-01-01");

    expect(short(await tasksOf(valentines))).toEqual([
      "2027-01-15 Gift ideas",
      "2027-01-31 Buy gift",
      "2027-01-31 Decide the plan",
      "2027-02-13 Confirm plans, wrap gift",
      "2027-02-14 Dinner out",
    ]);
  });

  it("template changes affect only tasks not created yet, unless applied now", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, { month: 3, day: 14 });
    await generate(w, "2027-01-01");

    const buyGift = must(
      await w.jordan
        .from("template_steps")
        .select("id")
        .eq("template_id", await templateId(w.jordan, "Birthday"))
        .eq("title", "Buy gift")
        .single(),
    ).id;
    must(await w.jordan.from("template_steps").update({ offset_days: 10 }).eq("id", buyGift).select("id"));

    // Existing task unchanged by generation...
    await generate(w, "2027-01-02");
    const due = async (year: string) =>
      (await tasksOf(occasionId)).find((t) => t.title === "Buy gift" && t.due_date.startsWith(year))?.due_date;
    expect(await due("2027")).toBe("2027-02-28");

    // ...next year's uses the new timing...
    await generate(w, "2028-01-01");
    expect(await due("2028")).toBe("2028-03-04");

    // ...and "apply now" updates this year's too.
    const w2 = await world();
    const { occasionId: occ2 } = await planDate(w2.jordan, { month: 3, day: 14 });
    await generate(w2, "2027-01-01");
    const step2 = must(
      await w2.jordan
        .from("template_steps")
        .select("id")
        .eq("template_id", await templateId(w2.jordan, "Birthday"))
        .eq("title", "Buy gift")
        .single(),
    ).id;
    must(await w2.jordan.from("template_steps").update({ offset_days: 10 }).eq("id", step2).select("id"));
    const applied = await admin.rpc("apply_steps_now_as_of", { target_id: occ2, as_of: "2027-01-02" });
    expect(applied.error).toBeNull();
    expect((await tasksOf(occ2)).find((t) => t.title === "Buy gift")?.due_date).toBe("2027-03-04");
  });

  it("apply now removes unfinished tasks for steps turned off, keeps finished ones", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, { month: 3, day: 14 });
    await generate(w, "2027-01-01");
    const steps = must(
      await w.jordan
        .from("template_steps")
        .select("id, title")
        .eq("template_id", await templateId(w.jordan, "Birthday")),
    );
    const step = (title: string) => steps.find((s) => s.title === title)!.id;
    const giftTask = must(
      await w.jordan.from("tasks").select("id").eq("occasion_id", occasionId).eq("title", "Gift ideas").single(),
    ).id;
    must(await w.jordan.from("tasks").update({ status: "done" }).eq("id", giftTask).select("id"));
    must(
      await w.jordan
        .from("occasion_steps")
        .insert([
          { occasion_id: occasionId, template_step_id: step("Buy card"), enabled: false },
          { occasion_id: occasionId, template_step_id: step("Gift ideas"), enabled: false },
        ], { defaultToNull: false })
        .select("occasion_id"),
    );
    await admin.rpc("apply_steps_now_as_of", { target_id: occasionId, as_of: "2027-01-02" });
    const titles = (await tasksOf(occasionId)).map((t) => t.title);
    expect(titles).not.toContain("Buy card");
    expect(titles).toContain("Gift ideas"); // done: kept as history
  });
});

describe("deleting an occasion", () => {
  it("removes unfinished tasks and keeps finished ones", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, { month: 3, day: 14 });
    await generate(w, "2027-01-01");
    const first = must(
      await w.jordan.from("tasks").select("id").eq("occasion_id", occasionId).eq("title", "Gift ideas").single(),
    ).id;
    must(await w.jordan.from("tasks").update({ status: "done" }).eq("id", first).select("id"));

    const del = await w.jordan.rpc("delete_occasion", { target_id: occasionId });
    expect(del.error).toBeNull();
    expect(short(await tasksOf(occasionId))).toEqual(["2027-02-12 Gift ideas"]);

    // And nothing comes back.
    await generate(w, "2027-01-02");
    expect(await tasksOf(occasionId)).toHaveLength(1);
  });

  it("deleting the important date does the same", async () => {
    const w = await world();
    const { occasionId, dateId } = await planDate(w.jordan, { month: 3, day: 14 });
    await generate(w, "2027-01-01");
    await w.jordan.from("important_dates").delete().eq("id", dateId);
    expect(await tasksOf(occasionId)).toEqual([]);
  });
});

describe("privacy", () => {
  it("planning for your partner's birthday is always private, and they see none of it", async () => {
    const w = await world();
    const caseyContact = must(
      await w.jordan.from("contacts").select("id").eq("represents_user_id", w.caseyId).single(),
    ).id;
    const { occasionId } = await planDate(w.jordan, {
      contactId: caseyContact,
      name: "Casey",
      month: 3,
      day: 14,
      visibility: "shared", // asks for shared...
    });
    await generate(w, "2027-01-01");

    const stored = must(await admin.from("occasions").select("visibility").eq("id", occasionId).single());
    expect(stored.visibility).toBe("private"); // ...gets private

    expect(must(await w.casey.from("occasions").select("id").eq("id", occasionId))).toEqual([]);
    expect(must(await w.casey.from("tasks").select("id").eq("occasion_id", occasionId))).toEqual([]);
    expect(must(await w.jordan.from("tasks").select("id").eq("occasion_id", occasionId))).toHaveLength(7);

    const assignees = must(await admin.from("tasks").select("assignee_id, visibility").eq("occasion_id", occasionId));
    expect(assignees.every((t) => t.assignee_id === w.jordanId && t.visibility === "private")).toBe(true);
  });

  it("making an occasion private, or reassigning it, carries over to its tasks", async () => {
    const w = await world();
    const christmas = await holidayId(w.jordan, "Christmas");
    await w.jordan.rpc("set_up_holiday_year", { target_year: 2027, picks: [{ occasion_id: christmas }] });
    await generate(w, "2027-10-01");

    must(await w.jordan.from("occasions").update({ default_assignee_id: w.caseyId }).eq("id", christmas).select("id"));
    let rows = must(await admin.from("tasks").select("assignee_id, visibility").eq("occasion_id", christmas));
    expect(rows.every((t) => t.assignee_id === w.caseyId)).toBe(true);

    must(await w.jordan.from("occasions").update({ visibility: "private" }).eq("id", christmas).select("id"));
    rows = must(await admin.from("tasks").select("assignee_id, visibility").eq("occasion_id", christmas));
    expect(rows.every((t) => t.visibility === "private" && t.assignee_id === w.jordanId)).toBe(true);
    expect(must(await w.casey.from("tasks").select("id").eq("occasion_id", christmas))).toEqual([]);
  });

  it("occasions for a private person are private", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, {
      name: "Pat",
      contactVisibility: "private",
      month: 5,
      day: 5,
      visibility: "shared",
    });
    const stored = must(await admin.from("occasions").select("visibility").eq("id", occasionId).single());
    expect(stored.visibility).toBe("private");
  });

  it("shared holiday tasks are visible to both partners, and to nobody else", async () => {
    const w = await world();
    const stranger = await makeTestHousehold("Occasions stranger", ["Riley"]);
    created.push(stranger);
    const riley = await signedInClient(stranger.members[0].email, stranger.members[0].password);

    const christmas = await holidayId(w.jordan, "Christmas");
    await w.jordan.rpc("set_up_holiday_year", { target_year: 2027, picks: [{ occasion_id: christmas }] });
    await generate(w, "2027-10-01");

    expect(must(await w.jordan.from("tasks").select("id").eq("occasion_id", christmas))).toHaveLength(7);
    expect(must(await w.casey.from("tasks").select("id").eq("occasion_id", christmas))).toHaveLength(7);
    expect(must(await riley.from("tasks").select("id").eq("occasion_id", christmas))).toEqual([]);
    expect(must(await riley.from("occasions").select("id").eq("id", christmas))).toEqual([]);

    const anon = anonClient();
    for (const table of ["templates", "occasions", "occurrences", "tasks", "holiday_years"] as const) {
      const { data } = await anon.from(table).select("*");
      expect(data ?? [], table).toEqual([]);
    }

    // The stranger can't set up or plan anything of ours.
    const theirs = await riley.rpc("add_holiday_to_year", { target_id: christmas, target_year: 2028 });
    expect(theirs.error?.message).toBe("Holiday not found");
  });

  it("a private task can't be assigned to your partner or to both", async () => {
    const w = await world();
    const toPartner = await w.jordan
      .from("tasks")
      .insert({ title: "Book table", due_date: "2027-01-10", visibility: "private", assignee_id: w.caseyId });
    expect(toPartner.error).not.toBeNull();

    const mine = must(
      await w.jordan
        .from("tasks")
        .insert({ title: "Book table", due_date: "2027-01-10", visibility: "private" })
        .select("id, assignee_id")
        .single(),
    );
    expect(mine.assignee_id).toBe(w.jordanId);
    // "Both" on a private task quietly stays with its owner.
    const toBoth = must(
      await w.jordan.from("tasks").update({ assignee_id: null }).eq("id", mine.id).select("assignee_id").single(),
    );
    expect(toBoth.assignee_id).toBe(w.jordanId);
  });

  it("shared tasks can go to the partner, but never to someone outside the household", async () => {
    const w = await world();
    const stranger = await makeTestHousehold("Occasions outsider", ["Morgan"]);
    created.push(stranger);

    const forCasey = must(
      await w.jordan
        .from("tasks")
        .insert({ title: "Pick up cake", due_date: "2027-01-10", visibility: "shared", assignee_id: w.caseyId })
        .select("id")
        .single(),
    );
    expect(must(await w.casey.from("tasks").select("id").eq("id", forCasey.id))).toHaveLength(1);

    const outsider = await w.jordan.from("tasks").insert({
      title: "Nope",
      due_date: "2027-01-10",
      visibility: "shared",
      assignee_id: stranger.members[0].userId,
    });
    expect(outsider.error).not.toBeNull();
  });

  it("task notes: both can add them on a shared task, only the owner sees a private one's", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, { month: 3, day: 14 });
    await generate(w, "2027-01-01");
    const shared = must(
      await w.jordan.from("tasks").select("id").eq("occasion_id", occasionId).eq("title", "Buy gift").single(),
    ).id;
    must(await w.casey.from("tasks").update({ notes: "The garden shop closes at 5" }).eq("id", shared).select("id"));
    const seen = must(await w.jordan.from("tasks").select("notes, edited").eq("id", shared).single());
    expect(seen).toEqual({ notes: "The garden shop closes at 5", edited: false }); // still follows the date

    const priv = must(
      await w.jordan
        .from("tasks")
        .insert({ title: "Book table", notes: "Ask for the window seat", due_date: "2027-01-10" })
        .select("id")
        .single(),
    ).id;
    expect(must(await w.casey.from("tasks").select("notes").eq("id", priv))).toEqual([]);
  });

  it("only the owner changes a task's visibility; finishing one records when", async () => {
    const w = await world();
    const task = must(
      await w.jordan
        .from("tasks")
        .insert({ title: "Pick up cake", due_date: "2027-01-10", visibility: "shared" })
        .select("id")
        .single(),
    );
    const byCasey = await w.casey.from("tasks").update({ visibility: "private" }).eq("id", task.id);
    expect(byCasey.error).not.toBeNull();

    const done = must(
      await w.casey.from("tasks").update({ status: "done" }).eq("id", task.id).select("completed_at").single(),
    );
    expect(done.completed_at).not.toBeNull();
  });

  it("generated tasks can't be deleted (skip them instead); hand-added ones can", async () => {
    const w = await world();
    const { occasionId } = await planDate(w.jordan, { month: 3, day: 14 });
    await generate(w, "2027-01-01");
    const gen = must(await w.jordan.from("tasks").select("id").eq("occasion_id", occasionId).limit(1).single()).id;
    await w.jordan.from("tasks").delete().eq("id", gen);
    expect(must(await admin.from("tasks").select("id").eq("id", gen))).toHaveLength(1);

    const manual = must(
      await w.jordan.from("tasks").insert({ title: "Call florist", due_date: "2027-01-10" }).select("id").single(),
    ).id;
    await w.jordan.from("tasks").delete().eq("id", manual);
    expect(must(await admin.from("tasks").select("id").eq("id", manual))).toEqual([]);
  });

  it("people can't create occurrences or generated tasks themselves, or pick 'today'", async () => {
    const w = await world();
    const christmas = await holidayId(w.jordan, "Christmas");
    const occ = await w.jordan.from("occurrences").insert({ occasion_id: christmas, cycle: 2027, date: "2027-12-25" });
    expect(occ.error).not.toBeNull();

    const asOf = await w.jordan.rpc("generate_tasks_as_of", {
      target_household: w.household.householdId,
      as_of: "2027-10-01",
    });
    expect(asOf.error).not.toBeNull();

    // The everyday version works (it uses the real date).
    expect((await w.jordan.rpc("generate_tasks")).error).toBeNull();
  });

  it("planning on a hidden date gives the same error as a missing one", async () => {
    const w = await world();
    const { dateId } = await planDate(w.jordan, { name: "Pat", contactVisibility: "private", month: 5, day: 5 });
    const tryPlan = (importantDateId: string) =>
      w.casey.from("occasions").insert({ kind: "date", title: "x", important_date_id: importantDateId });
    const hidden = await tryPlan(dateId);
    const missing = await tryPlan(randomUUID());
    expect(hidden.error?.message).toBe("Date not found");
    expect({ code: hidden.error?.code, message: hidden.error?.message }).toEqual({
      code: missing.error?.code,
      message: missing.error?.message,
    });
  });

  it("only the owner deletes an occasion; a hidden one gives the same error as a missing one", async () => {
    const w = await world();
    const christmas = await holidayId(w.jordan, "Christmas"); // owned by Jordan, the first member
    const byCasey = await w.casey.rpc("delete_occasion", { target_id: christmas });
    expect(byCasey.error).not.toBeNull();

    const { occasionId } = await planDate(w.jordan, { name: "Pat", contactVisibility: "private", month: 5, day: 5 });
    const hidden = await w.casey.rpc("delete_occasion", { target_id: occasionId });
    const missing = await w.casey.rpc("delete_occasion", { target_id: randomUUID() });
    expect(hidden.error?.message).toBe("Occasion not found");
    expect(hidden.error?.message).toBe(missing.error?.message);
  });

  it("handing a contact over retires the deleter's plans for that person", async () => {
    const w = await world();
    const { contactId, occasionId } = await planDate(w.jordan, { name: "Robin", month: 3, day: 14 });
    await generate(w, "2027-01-01");
    must(
      await w.casey
        .from("notes")
        .insert({ contact_id: contactId, body: "Casey's note", visibility: "private" })
        .select("id"),
    );

    expect((await w.jordan.rpc("delete_contact", { target_id: contactId })).error).toBeNull();
    const occ = must(await admin.from("occasions").select("deleted_at").eq("id", occasionId).single());
    expect(occ.deleted_at).not.toBeNull();
    expect(await tasksOf(occasionId)).toEqual([]);
  });
});
