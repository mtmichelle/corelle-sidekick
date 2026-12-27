import { revalidatePath } from "next/cache";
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
export function friendlyError(error: { code?: string } | null): string {
  switch (error?.code) {
    case "P0002":
      return "That person isn't available any more.";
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
