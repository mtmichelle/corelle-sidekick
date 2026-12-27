"use server";

import { redirect } from "next/navigation";
import { requireUserId } from "@/lib/auth";
import { friendlyError, refreshAll, text, visibility, type FormState } from "@/lib/form";
import { isUuid } from "@/lib/people";

function checkLink(link: string | null): string | null {
  if (link === null) return null;
  return /^https?:\/\//i.test(link) ? null : "Links must start with http:// or https://";
}

export async function createGift(_prev: FormState, formData: FormData): Promise<FormState> {
  const contactId = text(formData, "contact_id");
  const idea = text(formData, "idea");
  const link = text(formData, "link");
  const vis = visibility(formData);
  if (!contactId || !isUuid(contactId)) return { error: "Choose a person." };
  if (!idea) return { error: "Describe the gift idea." };
  const linkProblem = checkLink(link);
  if (linkProblem) return { error: linkProblem };
  if (!vis) return { error: "Choose who can see this gift idea." };

  const { supabase } = await requireUserId();
  const { error } = await supabase
    .from("gift_ideas")
    .insert({ contact_id: contactId, idea, link, visibility: vis });
  if (error) return { error: friendlyError(error) };

  refreshAll();
  redirect(`/people/${contactId}`);
}

export async function updateGift(
  id: string,
  contactId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const idea = text(formData, "idea");
  const link = text(formData, "link");
  const vis = visibility(formData);
  if (!isUuid(id)) return { error: friendlyError({ code: "P0002" }) };
  if (!idea) return { error: "Describe the gift idea." };
  const linkProblem = checkLink(link);
  if (linkProblem) return { error: linkProblem };
  if (!vis) return { error: "Choose who can see this gift idea." };

  const { supabase } = await requireUserId();
  const { data, error } = await supabase
    .from("gift_ideas")
    .update({ idea, link, visibility: vis })
    .eq("id", id)
    .select("id");
  if (error) return { error: friendlyError(error) };
  if (!data?.length) return { error: friendlyError({ code: "P0002" }) };

  refreshAll();
  redirect(`/people/${contactId}`);
}

export async function deleteGift(id: string, contactId: string): Promise<void> {
  if (isUuid(id)) {
    const { supabase } = await requireUserId();
    await supabase.from("gift_ideas").delete().eq("id", id);
  }
  refreshAll();
  redirect(`/people/${contactId}`);
}
