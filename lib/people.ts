import "server-only";
import { notFound } from "next/navigation";
import { requireUserId } from "@/lib/auth";
import type { Database } from "@/lib/database.types";

// Reads for the People screens. Every query runs as the signed-in user, so
// RLS decides what comes back; nothing here filters by visibility itself.

export type Visibility = Database["public"]["Enums"]["visibility"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);

export type Household = {
  meId: string;
  partner: { id: string; name: string } | null;
};

// Me and my partner, for labels like "Shared with Sam".
export async function getHousehold(): Promise<Household> {
  const { supabase, userId } = await requireUserId();
  const { data } = await supabase.from("profiles").select("id, display_name");
  const other = data?.find((p) => p.id !== userId);
  return {
    meId: userId,
    partner: other ? { id: other.id, name: other.display_name } : null,
  };
}

export async function listContacts() {
  const { supabase } = await requireUserId();
  const { data, error } = await supabase
    .from("contacts")
    .select("id, name, relationship, visibility, owner_id, represents_user_id")
    .order("name");
  if (error) throw new Error("Could not load people.");
  return data;
}

// One person and everything on them that the signed-in user can see.
// Shows a 404 if the id is unknown or the contact is private to someone else
// (the two look identical).
export async function getPerson(id: string) {
  if (!isUuid(id)) notFound();
  const { supabase } = await requireUserId();

  const [contact, dates, notes, gifts] = await Promise.all([
    supabase
      .from("contacts")
      .select("id, name, relationship, phone, email, address, visibility, owner_id, represents_user_id")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("important_dates")
      .select("id, kind, label, month, day, year")
      .eq("contact_id", id)
      .order("month")
      .order("day"),
    supabase
      .from("notes")
      .select("id, body, visibility, owner_id, created_at")
      .eq("contact_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("gift_ideas")
      .select("id, idea, link, visibility, owner_id, created_at")
      .eq("contact_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (contact.error || dates.error || notes.error || gifts.error) {
    throw new Error("Could not load this person.");
  }
  if (!contact.data) notFound();

  return {
    contact: contact.data,
    dates: dates.data,
    notes: notes.data,
    gifts: gifts.data,
  };
}

export async function getNote(id: string) {
  if (!isUuid(id)) notFound();
  const { supabase, userId } = await requireUserId();
  const { data } = await supabase
    .from("notes")
    .select("id, contact_id, body, visibility, owner_id, contact:contacts(name, visibility)")
    .eq("id", id)
    .maybeSingle();
  // Only the author edits a note, and only on a contact they can see;
  // anything else looks like "not found".
  if (!data || data.owner_id !== userId || !data.contact) notFound();
  return { ...data, contact: data.contact };
}

export async function getGift(id: string) {
  if (!isUuid(id)) notFound();
  const { supabase, userId } = await requireUserId();
  const { data } = await supabase
    .from("gift_ideas")
    .select("id, contact_id, idea, link, visibility, owner_id, contact:contacts(name, visibility)")
    .eq("id", id)
    .maybeSingle();
  if (!data || data.owner_id !== userId || !data.contact) notFound();
  return { ...data, contact: data.contact };
}

export async function getDate(id: string) {
  if (!isUuid(id)) notFound();
  const { supabase } = await requireUserId();
  const { data } = await supabase
    .from("important_dates")
    .select("id, contact_id, kind, label, month, day, year")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  return data;
}
