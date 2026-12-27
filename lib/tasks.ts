import "server-only";
import { notFound } from "next/navigation";
import { getHouseholdView, requireUserId } from "@/lib/auth";
import { todayIn } from "@/lib/dates";
import { isUuid } from "@/lib/ids";

// Reads for tasks. Every query runs as the signed-in user, so RLS decides
// what comes back; nothing here filters by visibility itself.

// One literal string, so the client library can work out the result's type.
const TASK_COLUMNS =
  "id, title, notes, due_date, do_now, status, snoozed_until, assignee_id, visibility, owner_id, completed_at, occasion:occasions(id, title), contact:contacts(id, name)";

// Everything Home needs. Runs generation first, so new tasks appear as soon
// as they're within 90 days (safe to repeat: it never makes duplicates).
export async function getHome() {
  const [view, { supabase }] = await Promise.all([getHouseholdView(), requireUserId()]);
  await supabase.rpc("generate_tasks");

  const today = todayIn(view.me.timezone);
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [open, recent, years] = await Promise.all([
    supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .eq("status", "todo")
      .order("due_date")
      .order("title"),
    supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .neq("status", "todo")
      .gte("completed_at", weekAgo)
      .order("completed_at", { ascending: false })
      .limit(10),
    supabase.from("holiday_years").select("year"),
  ]);
  if (open.error || recent.error || years.error) throw new Error("Could not load tasks.");

  return {
    view,
    today,
    tasks: open.data,
    recentlyFinished: recent.data,
    holidayYears: years.data.map((y) => y.year),
  };
}

export type HomeTask = Awaited<ReturnType<typeof getHome>>["tasks"][number];

// One task the signed-in user can see, or a 404 (missing and hidden look
// the same).
export async function getTask(id: string) {
  if (!isUuid(id)) notFound();
  const { supabase } = await requireUserId();
  const { data } = await supabase
    .from("tasks")
    .select(
      "id, title, notes, due_date, do_now, status, snoozed_until, assignee_id, visibility, owner_id, completed_at, contact_id, occasion_id, occurrence_id, edited, occasion:occasions(id, title, important_date:important_dates(contact:contacts(id, name, address))), contact:contacts(id, name, address)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  // The person it's for: picked on the task, or the one whose date the
  // occasion is planned on. RLS only returns people the user can see.
  const person = data.contact ?? data.occasion?.important_date?.contact ?? null;
  return { ...data, person };
}

