import { addDays } from "./dates";

// Sorting tasks into the Home screen's groups. Kept separate from the page
// so it can be tested with fixed dates.

export type GroupableTask = {
  id: string;
  due_date: string;
  do_now: boolean;
  status: "todo" | "done" | "skipped";
  snoozed_until: string | null;
  assignee_id: string | null;
};

export type GroupKey = "do_now" | "overdue" | "this_week" | "next_30" | "next_60" | "next_90" | "later";

export const GROUP_LABELS: Record<GroupKey, string> = {
  do_now: "Do now",
  overdue: "Overdue",
  this_week: "This week",
  next_30: "Next 30 days",
  next_60: "Next 60 days",
  next_90: "Next 90 days",
  later: "Later",
};

const ORDER: GroupKey[] = ["do_now", "overdue", "this_week", "next_30", "next_60", "next_90", "later"];

export function groupOf(task: GroupableTask, today: string): GroupKey {
  // Added late: everything already past shows once, as "do now".
  if (task.do_now) return "do_now";
  if (task.due_date < today) return "overdue";
  if (task.due_date <= addDays(today, 6)) return "this_week";
  if (task.due_date <= addDays(today, 30)) return "next_30";
  if (task.due_date <= addDays(today, 60)) return "next_60";
  if (task.due_date <= addDays(today, 90)) return "next_90";
  return "later";
}

// "mine": assigned to me or to both of us. "all": everything I can see.
export type TaskFilter = "mine" | "all";

export function isSnoozed(task: GroupableTask, today: string) {
  return task.snoozed_until !== null && task.snoozed_until > today;
}

// Unfinished, not snoozed tasks in display order: groups in a fixed order,
// each sorted by due date (the database already sorts by date then title).
export function groupTasks<T extends GroupableTask>(
  tasks: T[],
  today: string,
  meId: string,
  filter: TaskFilter = "mine",
): { key: GroupKey; label: string; tasks: T[] }[] {
  const groups = new Map<GroupKey, T[]>();
  for (const task of tasks) {
    if (task.status !== "todo" || isSnoozed(task, today)) continue;
    if (filter === "mine" && task.assignee_id !== null && task.assignee_id !== meId) continue;
    const key = groupOf(task, today);
    groups.set(key, [...(groups.get(key) ?? []), task]);
  }
  return ORDER.filter((key) => groups.has(key)).map((key) => ({
    key,
    label: GROUP_LABELS[key],
    tasks: groups.get(key)!,
  }));
}

// Which year's holidays Home should ask about, if any: from December 26
// it's next year; otherwise this year, if it was never set up.
export function holidayYearToSetUp(today: string, setUpYears: number[]): number | null {
  const year = Number(today.slice(0, 4));
  const target = today.slice(5) >= "12-26" ? year + 1 : year;
  return setUpYears.includes(target) ? null : target;
}
