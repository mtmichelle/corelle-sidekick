"use server";

import { requireUserId } from "@/lib/auth";

export type PasswordState = { error: string } | { done: true } | null;

export async function changePassword(
  _prev: PasswordState,
  formData: FormData,
): Promise<PasswordState> {
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const repeat = String(formData.get("repeat") ?? "");

  if (next.length < 12) return { error: "Use at least 12 characters." };
  if (next !== repeat) return { error: "The new passwords don't match." };

  const { supabase } = await requireUserId();
  const { error } = await supabase.auth.updateUser({
    password: next,
    current_password: current,
  });
  if (error) {
    return {
      error:
        error.code === "same_password"
          ? "That's your current password. Choose a new one."
          : "Couldn't change your password. Check your current password and try again.",
    };
  }
  return { done: true };
}
