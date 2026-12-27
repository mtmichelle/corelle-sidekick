import { DATE_KINDS, describeHolidayRule, formatDay, formatMonthDay } from "./dates";

// Small display helpers shared by the occasion screens.

type Contact = { id: string; name: string; visibility: "private" | "shared"; represents_user_id: string | null };

export type OccasionLike = {
  kind: "date" | "holiday" | "event";
  owner_id: string;
  event_date: string | null;
  holiday_rule: "fixed" | "nth_weekday" | "easter" | "manual" | null;
  rule_month: number | null;
  rule_day: number | null;
  rule_weekday: number | null;
  rule_nth: number | null;
  important_date: {
    kind: keyof typeof DATE_KINDS;
    label: string | null;
    month: number;
    day: number;
    contact: Contact | null;
  } | null;
};

// "Linda Rivera's Birthday · Every year on March 14", "Second Sunday of May"...
export function describeOccasion(o: OccasionLike): string {
  if (o.kind === "holiday") return describeHolidayRule(o);
  if (o.kind === "event") return o.event_date ? `Once, on ${formatDay(o.event_date, true)}` : "Once";
  const d = o.important_date;
  if (!d) return "Every year";
  return `${d.label ?? DATE_KINDS[d.kind]} · Every year on ${formatMonthDay(d.month, d.day)}`;
}

// Whether, and why, an occasion's visibility is fixed. Mirrors the database:
// plans for a private person, or for your partner, are always private.
export function visibilityMode(
  contact: Contact | null,
  ownerId: string,
  meId: string,
): "choose" | "private-contact" | "partner" | "fixed" {
  if (contact?.represents_user_id && contact.represents_user_id !== ownerId) return "partner";
  if (contact?.visibility === "private") return "private-contact";
  return ownerId === meId ? "choose" : "fixed";
}

export const KIND_LABELS = { holiday: "Holidays", date: "People's dates", event: "Events" } as const;
