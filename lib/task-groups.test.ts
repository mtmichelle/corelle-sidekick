import { describe, expect, it } from "vitest";
import { groupOf, groupTasks, holidayYearToSetUp, type GroupableTask } from "./task-groups";

const ME = "me";
const PARTNER = "partner";
const task = (over: Partial<GroupableTask>): GroupableTask => ({
  id: Math.random().toString(),
  due_date: "2027-01-10",
  do_now: false,
  status: "todo",
  snoozed_until: null,
  assignee_id: null,
  ...over,
});

describe("groupOf", () => {
  const today = "2027-01-10";
  it.each([
    ["2027-01-09", "overdue"],
    ["2027-01-10", "this_week"],
    ["2027-01-16", "this_week"],
    ["2027-01-17", "next_30"],
    ["2027-02-09", "next_30"],
    ["2027-02-10", "next_60"],
    ["2027-03-11", "next_60"],
    ["2027-03-12", "next_90"],
    ["2027-04-10", "next_90"],
    ["2027-04-11", "later"],
  ])("due %s is %s", (due, group) => {
    expect(groupOf(task({ due_date: due }), today)).toBe(group);
  });

  it("'do now' tasks stay in Do now, even after their day", () => {
    expect(groupOf(task({ due_date: "2027-01-08", do_now: true }), today)).toBe("do_now");
  });
});

describe("groupTasks", () => {
  const today = "2027-01-10";
  it("leaves out finished and snoozed tasks; snooze ends on its day", () => {
    const groups = groupTasks(
      [
        task({ id: "done", status: "done" }),
        task({ id: "skipped", status: "skipped" }),
        task({ id: "snoozed", snoozed_until: "2027-01-11" }),
        task({ id: "snooze-over", snoozed_until: "2027-01-10" }),
      ],
      today,
      ME,
    );
    expect(groups.flatMap((g) => g.tasks.map((t) => t.id))).toEqual(["snooze-over"]);
  });

  it("'mine' shows my tasks and both of ours; 'all' adds my partner's", () => {
    const tasks = [
      task({ id: "mine", assignee_id: ME }),
      task({ id: "both", assignee_id: null }),
      task({ id: "theirs", assignee_id: PARTNER }),
    ];
    const ids = (filter: "mine" | "all") =>
      groupTasks(tasks, today, ME, filter).flatMap((g) => g.tasks.map((t) => t.id));
    expect(ids("mine")).toEqual(["mine", "both"]);
    expect(ids("all")).toEqual(["mine", "both", "theirs"]);
  });

  it("orders groups Do now, Overdue, This week, then later ones", () => {
    const groups = groupTasks(
      [
        task({ due_date: "2027-03-01" }),
        task({ due_date: "2027-01-12" }),
        task({ due_date: "2027-01-01" }),
        task({ due_date: "2027-01-10", do_now: true }),
      ],
      today,
      ME,
    );
    expect(groups.map((g) => g.label)).toEqual(["Do now", "Overdue", "This week", "Next 60 days"]);
  });
});

describe("holidayYearToSetUp", () => {
  it("asks about next year from December 26", () => {
    expect(holidayYearToSetUp("2026-12-25", [2026])).toBeNull();
    expect(holidayYearToSetUp("2026-12-26", [2026])).toBe(2027);
    expect(holidayYearToSetUp("2026-12-31", [2026, 2027])).toBeNull();
  });

  it("asks about this year if it was never set up", () => {
    expect(holidayYearToSetUp("2027-03-01", [])).toBe(2027);
    expect(holidayYearToSetUp("2027-03-01", [2027])).toBeNull();
  });
});
