"use server";

import { redirect } from "next/navigation";
import { requireUserId } from "@/lib/auth";
import { isValidMonthDay, type DateKind } from "@/lib/dates";
import { friendlyError, integer, refreshAll, text, visibility, type FormState } from "@/lib/form";
import { isUuid } from "@/lib/people";

function contactFields(formData: FormData) {
  return {
    name: text(formData, "name"),
    relationship: text(formData, "relationship"),
    phone: text(formData, "phone"),
    email: text(formData, "email"),
    address: text(formData, "address"),
  };
}

export async function createContact(_prev: FormState, formData: FormData): Promise<FormState> {
  const fields = contactFields(formData);
  const vis = visibility(formData);
  if (!fields.name) return { error: "Enter a name." };
  if (!vis) return { error: "Choose who can see this person." };

  const { supabase } = await requireUserId();
  const { data, error } = await supabase
    .from("contacts")
    .insert({ ...fields, name: fields.name, visibility: vis })
    .select("id")
    .single();
  if (error) return { error: friendlyError(error) };

  refreshAll();
  redirect(`/people/${data.id}`);
}

export async function updateContact(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isUuid(id)) return { error: friendlyError({ code: "P0002" }) };
  const fields = contactFields(formData);
  if (!fields.name) return { error: "Enter a name." };

  // Visibility is only in the form for the owner; leave it alone otherwise.
  const vis = visibility(formData);
  const changes = { ...fields, name: fields.name, ...(vis ? { visibility: vis } : {}) };

  const { supabase } = await requireUserId();
  const { data, error } = await supabase.from("contacts").update(changes).eq("id", id).select("id");
  if (error) return { error: friendlyError(error) };
  if (!data?.length) return { error: friendlyError({ code: "P0002" }) };

  refreshAll();
  redirect(`/people/${id}`);
}

export async function deleteContact(id: string): Promise<void> {
  if (!isUuid(id)) redirect("/people");
  const { supabase } = await requireUserId();
  await supabase.rpc("delete_contact", { target_id: id });
  // Same outcome whatever happened: the person leaves the list.
  refreshAll();
  redirect("/people");
}

function dateFields(formData: FormData) {
  const kind = formData.get("kind");
  return {
    kind: (kind === "birthday" || kind === "anniversary" || kind === "other" ? kind : null) as DateKind | null,
    label: text(formData, "label"),
    month: integer(formData, "month"),
    day: integer(formData, "day"),
    year: integer(formData, "year"),
    leap_day_rule: formData.get("leap_day_rule") === "mar1" ? ("mar1" as const) : ("feb28" as const),
  };
}

function checkDate(f: ReturnType<typeof dateFields>): string | null {
  if (!f.kind) return "Choose what kind of date this is.";
  if (f.month === null || f.day === null) return "Choose a month and day.";
  if (!isValidMonthDay(f.month, f.day, f.year)) {
    return f.year !== null
      ? "That date doesn't exist. Check the day, month and year (1900 to 2100)."
      : "That date doesn't exist. Check the day and month.";
  }
  return null;
}

export async function addDate(
  contactId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isUuid(contactId)) return { error: friendlyError({ code: "P0002" }) };
  const f = dateFields(formData);
  const problem = checkDate(f);
  if (problem) return { error: problem };

  const { supabase } = await requireUserId();
  const { error } = await supabase.from("important_dates").insert({
    contact_id: contactId,
    kind: f.kind!,
    label: f.label,
    month: f.month!,
    day: f.day!,
    year: f.year,
    leap_day_rule: f.leap_day_rule,
  });
  if (error) return { error: friendlyError(error) };

  refreshAll();
  redirect(`/people/${contactId}`);
}

export async function updateDate(
  id: string,
  contactId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isUuid(id)) return { error: friendlyError({ code: "P0002" }) };
  const f = dateFields(formData);
  const problem = checkDate(f);
  if (problem) return { error: problem };

  const { supabase } = await requireUserId();
  const { data, error } = await supabase
    .from("important_dates")
    .update({ kind: f.kind!, label: f.label, month: f.month!, day: f.day!, year: f.year, leap_day_rule: f.leap_day_rule })
    .eq("id", id)
    .select("id");
  if (error) return { error: friendlyError(error) };
  if (!data?.length) return { error: friendlyError({ code: "P0002" }) };

  // Plans on this date move to match (unfinished steps only).
  await supabase.rpc("generate_tasks");

  refreshAll();
  redirect(`/people/${contactId}`);
}

export async function deleteDate(id: string, contactId: string): Promise<void> {
  if (isUuid(id)) {
    const { supabase } = await requireUserId();
    await supabase.from("important_dates").delete().eq("id", id);
  }
  refreshAll();
  redirect(`/people/${contactId}`);
}
