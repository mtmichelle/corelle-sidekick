"use server";

import { redirect } from "next/navigation";
import { getHouseholdView, requireUserId } from "@/lib/auth";
import { daysBetween, todayIn } from "@/lib/dates";
import { assignee, friendlyError, isoDate, refreshAll, text, visibility, type FormState } from "@/lib/form";
import { isUuid } from "@/lib/ids";

const NOT_FOUND = "That occasion isn't available any more.";

// Plan for a person's important date (repeats every year), or a one-off event.
export async function createOccasion(_prev: FormState, formData: FormData): Promise<FormState> {
  const dateId = text(formData, "important_date_id");
  const title = text(formData, "title");
  const templateId = text(formData, "template_id");
  const vis = visibility(formData);
  const who = assignee(formData);
  if (dateId && !isUuid(dateId)) return { error: "That date isn't available any more." };
  if (!title) return { error: "Enter a name for this occasion." };
  if (!templateId || !isUuid(templateId)) return { error: "Choose a template." };
  if (!vis) return { error: "Choose who can see this." };
  if (!who.ok) return { error: "Choose who it's for." };

  let eventDate: string | null = null;
  if (!dateId) {
    eventDate = isoDate(formData, "event_date");
    const view = await getHouseholdView();
    if (!eventDate || eventDate < todayIn(view.me.timezone)) return { error: "Choose a date from today on." };
  }

  const { supabase } = await requireUserId();
  if (dateId) {
    // Already planned? Go there instead of planning twice.
    const { data: existing } = await supabase
      .from("occasions")
      .select("id")
      .eq("important_date_id", dateId)
      .is("deleted_at", null)
      .limit(1);
    if (existing?.[0]) redirect(`/occasions/${existing[0].id}`);
  }

  const { data, error } = await supabase
    .from("occasions")
    .insert({
      kind: dateId ? "date" : "event",
      title,
      template_id: templateId,
      important_date_id: dateId,
      event_date: eventDate,
      visibility: vis,
      default_assignee_id: who.value,
    })
    .select("id")
    .single();
  if (error) return { error: friendlyError(error, "That date isn't available any more.") };

  await supabase.rpc("generate_tasks");
  refreshAll();
  redirect(`/occasions/${data.id}`);
}

export async function updateOccasion(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!isUuid(id)) return { error: NOT_FOUND };
  const title = text(formData, "title");
  const templateId = text(formData, "template_id");
  const who = assignee(formData);
  if (!title) return { error: "Enter a name for this occasion." };
  if (!templateId || !isUuid(templateId)) return { error: "Choose a template." };
  if (!who.ok) return { error: "Choose who it's for." };

  const { supabase, userId } = await requireUserId();
  const { data: current } = await supabase
    .from("occasions")
    .select("kind, owner_id, template_id")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!current) return { error: NOT_FOUND };

  const changes: {
    title: string;
    template_id: string;
    default_assignee_id: string | null;
    visibility?: "private" | "shared";
    in_usual_list?: boolean;
    event_date?: string;
  } = { title, template_id: templateId, default_assignee_id: who.value };

  // Only the owner chooses who sees it (the database also enforces this).
  const vis = visibility(formData);
  if (vis && current.owner_id === userId) changes.visibility = vis;
  if (current.kind === "holiday") changes.in_usual_list = formData.get("in_usual_list") === "on";
  if (current.kind === "event") {
    const eventDate = isoDate(formData, "event_date");
    if (!eventDate) return { error: "Choose a date." };
    changes.event_date = eventDate;
  }

  const { data, error } = await supabase.from("occasions").update(changes).eq("id", id).select("id");
  if (error) return { error: friendlyError(error, NOT_FOUND) };
  if (!data?.length) return { error: NOT_FOUND };

  // A new template replaces this year's unfinished steps; otherwise just fill
  // in anything new.
  if (templateId !== current.template_id) await supabase.rpc("apply_steps_now", { target_id: id });
  else await supabase.rpc("generate_tasks");
  refreshAll();
  redirect(`/occasions/${id}`);
}

// This occasion's changes to its template's steps: on/off, name, days before.
// Only differences from the template are stored.
export async function saveSteps(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!isUuid(id)) return { error: NOT_FOUND };
  const { supabase } = await requireUserId();
  const { data: occasion } = await supabase
    .from("occasions")
    .select("template_id")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!occasion?.template_id) return { error: NOT_FOUND };
  const { data: steps } = await supabase
    .from("template_steps")
    .select("id, title, offset_days")
    .eq("template_id", occasion.template_id);
  if (!steps) return { error: NOT_FOUND };

  const overrides = [];
  for (const step of steps) {
    const enabled = formData.get(`enabled_${step.id}`) === "on";
    const title = text(formData, `title_${step.id}`) ?? step.title;
    const daysText = text(formData, `days_${step.id}`);
    const days = daysText === null ? step.offset_days : Number(daysText);
    if (!Number.isInteger(days) || days < 0 || days > 300) {
      return { error: "Days before must be a whole number from 0 to 300." };
    }
    if (title.length > 120) return { error: "Step names can be up to 120 characters." };
    if (!enabled || title !== step.title || days !== step.offset_days) {
      overrides.push({
        occasion_id: id,
        template_step_id: step.id,
        enabled,
        title: title === step.title ? null : title,
        offset_days: days === step.offset_days ? null : days,
      });
    }
  }

  const removed = await supabase.from("occasion_steps").delete().eq("occasion_id", id);
  if (removed.error) return { error: friendlyError(removed.error, NOT_FOUND) };
  if (overrides.length > 0) {
    const { error } = await supabase.from("occasion_steps").insert(overrides);
    if (error) return { error: friendlyError(error, NOT_FOUND) };
  }

  if (formData.get("apply_now") === "on") await supabase.rpc("apply_steps_now", { target_id: id });
  else await supabase.rpc("generate_tasks");
  refreshAll();
  redirect(`/occasions/${id}`);
}

// Celebrate one year's occasion on another day, or (empty) on the date itself.
export async function setCelebrationDay(
  occurrenceId: string,
  occasionId: string,
  officialDate: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isUuid(occurrenceId) || !isUuid(occasionId)) return { error: NOT_FOUND };
  const raw = text(formData, "celebrate_on");
  const day = raw === null ? null : isoDate(formData, "celebrate_on");
  if (raw !== null && !day) return { error: "Choose a day." };
  if (day && Math.abs(daysBetween(officialDate, day)) > 60) {
    return { error: "Choose a day within 60 days of the date." };
  }

  const { supabase } = await requireUserId();
  const { error } = await supabase.rpc("set_celebration_day", {
    target_occurrence: occurrenceId,
    ...(day && day !== officialDate ? { celebrate_on: day } : {}),
  });
  if (error) return { error: friendlyError(error, NOT_FOUND) };

  refreshAll();
  redirect(`/occasions/${occasionId}`);
}

export async function deleteOccasion(id: string): Promise<void> {
  if (isUuid(id)) {
    const { supabase } = await requireUserId();
    await supabase.rpc("delete_occasion", { target_id: id });
  }
  refreshAll();
  redirect("/occasions");
}
