"use server";

import { redirect } from "next/navigation";
import { requireUserId } from "@/lib/auth";
import { friendlyError, refreshAll, text, type FormState } from "@/lib/form";
import { isUuid } from "@/lib/ids";

const NOT_FOUND = "That template isn't available any more.";

export async function createTemplate(_prev: FormState, formData: FormData): Promise<FormState> {
  const name = text(formData, "name");
  if (!name) return { error: "Enter a name." };
  const { supabase } = await requireUserId();
  const { data, error } = await supabase.from("templates").insert({ name }).select("id").single();
  if (error) return { error: friendlyError(error, NOT_FOUND) };
  refreshAll();
  redirect(`/templates/${data.id}`);
}

const parseDays = (value: string | null) => (value !== null && /^\d+$/.test(value) ? Number(value) : null);

// Name and steps. Changes apply to tasks not created yet, or to this year's
// unfinished ones too if "apply now" is ticked.
export async function saveTemplate(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!isUuid(id)) return { error: NOT_FOUND };
  const name = text(formData, "name");
  if (!name) return { error: "Enter a name." };

  const { supabase } = await requireUserId();
  const { data: steps } = await supabase
    .from("template_steps")
    .select("id, title, offset_days, position")
    .eq("template_id", id);
  if (!steps) return { error: NOT_FOUND };

  const updates = [];
  const removals = [];
  for (const step of steps) {
    if (formData.get(`remove_${step.id}`) === "on") {
      removals.push(step.id);
      continue;
    }
    const title = text(formData, `title_${step.id}`);
    const days = parseDays(text(formData, `days_${step.id}`));
    if (!title) return { error: "Every step needs a name (or tick Remove)." };
    if (days === null || days > 300) return { error: "Days before must be a whole number from 0 to 300." };
    if (title !== step.title || days !== step.offset_days) updates.push({ id: step.id, title, offset_days: days });
  }

  const additions = [];
  let position = Math.max(0, ...steps.map((s) => s.position));
  for (const key of ["new_0", "new_1", "new_2"]) {
    const title = text(formData, `title_${key}`);
    if (!title) continue;
    const days = parseDays(text(formData, `days_${key}`));
    if (days === null || days > 300) return { error: `Enter days before for "${title}" (0 to 300).` };
    additions.push({ template_id: id, title, offset_days: days, position: ++position });
  }

  const renamed = await supabase.from("templates").update({ name }).eq("id", id).select("id");
  if (renamed.error || !renamed.data?.length) return { error: friendlyError(renamed.error, NOT_FOUND) };
  for (const u of updates) {
    const { error } = await supabase.from("template_steps").update({ title: u.title, offset_days: u.offset_days }).eq("id", u.id);
    if (error) return { error: friendlyError(error, NOT_FOUND) };
  }
  if (removals.length > 0) {
    const { error } = await supabase.from("template_steps").delete().in("id", removals);
    if (error) return { error: friendlyError(error, NOT_FOUND) };
  }
  if (additions.length > 0) {
    const { error } = await supabase.from("template_steps").insert(additions);
    if (error) return { error: friendlyError(error, NOT_FOUND) };
  }

  if (formData.get("apply_now") === "on") await supabase.rpc("apply_template_now", { target_template: id });
  else await supabase.rpc("generate_tasks");
  refreshAll();
  redirect(`/templates/${id}`);
}
