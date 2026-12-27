"use server";

import { redirect } from "next/navigation";
import { getHouseholdView, requireUserId } from "@/lib/auth";
import { addDays, todayIn } from "@/lib/dates";
import { assignee, friendlyError, isoDate, refreshAll, text, visibility, type FormState } from "@/lib/form";
import { isUuid } from "@/lib/ids";

const TASK_NOT_FOUND = "That task isn't available any more.";

// Only send people back to pages inside the app.
const safeReturn = (to: string | undefined) => (to && to.startsWith("/") && !to.startsWith("//") ? to : "/");

// Done, skipped, or back to "to do". Snoozing ends when a task is finished.
export async function setTaskStatus(id: string, status: string, returnTo?: string): Promise<void> {
  if (isUuid(id) && (status === "todo" || status === "done" || status === "skipped")) {
    const { supabase } = await requireUserId();
    await supabase.from("tasks").update({ status, snoozed_until: null }).eq("id", id);
  }
  refreshAll();
  if (returnTo) redirect(safeReturn(returnTo));
}

// Hide a task until a day (tomorrow or later). Its due date doesn't change.
export async function snoozeTask(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!isUuid(id)) return { error: TASK_NOT_FOUND };
  const until = isoDate(formData, "until");
  const view = await getHouseholdView();
  const tomorrow = addDays(todayIn(view.me.timezone), 1);
  if (!until || until < tomorrow) return { error: "Choose a day from tomorrow on." };

  const { supabase } = await requireUserId();
  const { data, error } = await supabase.from("tasks").update({ snoozed_until: until }).eq("id", id).select("id");
  if (error) return { error: friendlyError(error, TASK_NOT_FOUND) };
  if (!data?.length) return { error: TASK_NOT_FOUND };

  refreshAll();
  redirect("/");
}

export async function unsnoozeTask(id: string): Promise<void> {
  if (isUuid(id)) {
    const { supabase } = await requireUserId();
    await supabase.from("tasks").update({ snoozed_until: null }).eq("id", id);
  }
  refreshAll();
}

function taskFields(formData: FormData) {
  return {
    title: text(formData, "title"),
    notes: text(formData, "notes"),
    due: isoDate(formData, "due_date"),
    assignee: assignee(formData),
    vis: visibility(formData),
  };
}

function checkTask(f: ReturnType<typeof taskFields>): string | null {
  if (!f.title) return "Enter what needs doing.";
  if (f.notes && f.notes.length > 2000) return "Notes can be up to 2,000 characters.";
  if (!f.due) return "Choose a day to do it by.";
  if (!f.vis) return "Choose who can see this task.";
  if (!f.assignee.ok) return "Choose who it's for.";
  return null;
}

export async function createTask(_prev: FormState, formData: FormData): Promise<FormState> {
  const f = taskFields(formData);
  const problem = checkTask(f);
  if (problem) return { error: problem };
  const contactId = text(formData, "contact_id");
  if (contactId && !isUuid(contactId)) return { error: friendlyError({ code: "P0002" }) };

  const { supabase } = await requireUserId();
  const { error } = await supabase.from("tasks").insert({
    title: f.title!,
    notes: f.notes,
    due_date: f.due!,
    visibility: f.vis!,
    assignee_id: f.assignee.ok ? f.assignee.value : null,
    contact_id: contactId,
  });
  if (error) return { error: friendlyError(error) };

  refreshAll();
  redirect("/");
}

export async function updateTask(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!isUuid(id)) return { error: TASK_NOT_FOUND };
  const f = taskFields(formData);
  const problem = checkTask(f);
  if (problem) return { error: problem };

  const { supabase, userId } = await requireUserId();
  const { data: current } = await supabase.from("tasks").select("owner_id, occasion_id, title, due_date").eq("id", id).maybeSingle();
  if (!current) return { error: TASK_NOT_FOUND };

  const changes: {
    notes: string | null;
    assignee_id: string | null;
    title?: string;
    due_date?: string;
    visibility?: "private" | "shared";
    contact_id?: string | null;
  } = { notes: f.notes, assignee_id: f.assignee.ok ? f.assignee.value : null };
  // Only send title and date when they changed: changing them marks the task
  // as edited by hand, so it stops following the occasion's date.
  if (f.title !== current.title) changes.title = f.title!;
  if (f.due !== current.due_date) changes.due_date = f.due!;
  // Only the owner of a hand-added task chooses who sees it and who it's about.
  if (current.owner_id === userId && !current.occasion_id) {
    changes.visibility = f.vis!;
    const contactId = text(formData, "contact_id");
    if (contactId && !isUuid(contactId)) return { error: friendlyError({ code: "P0002" }) };
    changes.contact_id = contactId;
  }

  const { data, error } = await supabase.from("tasks").update(changes).eq("id", id).select("id");
  if (error) return { error: friendlyError(error, TASK_NOT_FOUND) };
  if (!data?.length) return { error: TASK_NOT_FOUND };

  refreshAll();
  redirect("/");
}

export async function deleteTask(id: string): Promise<void> {
  if (isUuid(id)) {
    const { supabase } = await requireUserId();
    await supabase.from("tasks").delete().eq("id", id);
  }
  refreshAll();
  redirect("/");
}
