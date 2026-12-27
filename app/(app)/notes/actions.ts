"use server";

import { redirect } from "next/navigation";
import { requireUserId } from "@/lib/auth";
import { friendlyError, refreshAll, text, visibility, type FormState } from "@/lib/form";
import { isUuid } from "@/lib/people";

export async function createNote(_prev: FormState, formData: FormData): Promise<FormState> {
  const contactId = text(formData, "contact_id");
  const body = text(formData, "body");
  const vis = visibility(formData);
  if (!contactId || !isUuid(contactId)) return { error: "Choose a person." };
  if (!body) return { error: "Write the note first." };
  if (!vis) return { error: "Choose who can see this note." };

  const { supabase } = await requireUserId();
  const { error } = await supabase
    .from("notes")
    .insert({ contact_id: contactId, body, visibility: vis });
  if (error) return { error: friendlyError(error) };

  refreshAll();
  redirect(`/people/${contactId}`);
}

export async function updateNote(
  id: string,
  contactId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const body = text(formData, "body");
  const vis = visibility(formData);
  if (!isUuid(id)) return { error: friendlyError({ code: "P0002" }) };
  if (!body) return { error: "The note can't be empty." };
  if (!vis) return { error: "Choose who can see this note." };

  const { supabase } = await requireUserId();
  const { data, error } = await supabase
    .from("notes")
    .update({ body, visibility: vis })
    .eq("id", id)
    .select("id");
  if (error) return { error: friendlyError(error) };
  if (!data?.length) return { error: friendlyError({ code: "P0002" }) };

  refreshAll();
  redirect(`/people/${contactId}`);
}

export async function deleteNote(id: string, contactId: string): Promise<void> {
  if (isUuid(id)) {
    const { supabase } = await requireUserId();
    await supabase.from("notes").delete().eq("id", id);
  }
  refreshAll();
  redirect(`/people/${contactId}`);
}
