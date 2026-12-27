"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/form";
import { SubmitButton } from "../submit-button";
import { FormError, inputClass } from "../ui";

// "Snooze until": hides the task from Home until that day.
export function SnoozeForm({
  action,
  tomorrow,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  tomorrow: string;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Snooze until</span>
        <input name="until" type="date" min={tomorrow} defaultValue={tomorrow} required className={inputClass} />
        <span className="text-xs text-zinc-500">Hidden from Home until then. The &ldquo;do by&rdquo; day stays the same.</span>
      </label>
      <FormError message={state?.error} />
      <SubmitButton pendingText="Snoozing…">Snooze</SubmitButton>
    </form>
  );
}
