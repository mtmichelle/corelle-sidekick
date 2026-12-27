import { revalidatePath } from "next/cache";
import { isIsoDate } from "./dates";
import { isUuid } from "./ids";
import type { Visibility } from "./people";

// Helpers for server actions.

export type FormState = { error: string } | null;

// Trimmed text, or null when empty.
export function text(formData: FormData, name: string): string | null {
  const value = String(formData.get(name) ?? "").trim();
  return value === "" ? null : value;
}

export function visibility(formData: FormData): Visibility | null {
  const value = formData.get("visibility");
  return value === "private" || value === "shared" ? value : null;
}

export function integer(formData: FormData, name: string): number | null {
  const value = text(formData, name);
  if (value === null || !/^\d+$/.test(value)) return null;
  return Number(value);
}

// A safe message for the person using the form. Never passes on the
// database's own text: it can contain the row's values.
// notFound: what to say when the item is missing or hidden (the two look
// the same on purpose).
export function friendlyError(
  error: { code?: string } | null,
  notFound = "That person isn't available any more.",
): string {
  switch (error?.code) {
    case "P0002":
      return notFound;
    case "22023":
      return "Check the dates and try again.";
    case "23503":
    case "23514":
      return "Something in the form isn't allowed. Check the values and try again.";
    case "42501":
      return "You don't have permission to do that.";
    default:
      return "Something went wrong. Please try again.";
  }
}

// After any change, make every screen show fresh data.
export function refreshAll() {
  revalidatePath("/", "layout");
}

// A "YYYY-MM-DD" day from a date input, or null.
export function isoDate(formData: FormData, name: string): string | null {
  const value = text(formData, name);
  return value !== null && isIsoDate(value) ? value : null;
}

// "Assigned to": a household member's id, or "both" (stored as null).
// The database checks the id belongs to the household.
export function assignee(formData: FormData): { ok: true; value: string | null } | { ok: false } {
  const value = text(formData, "assignee");
  if (value === "both") return { ok: true, value: null };
  if (value !== null && isUuid(value)) return { ok: true, value };
  return { ok: false };
}
