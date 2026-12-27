"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/form";
import { SubmitButton } from "../submit-button";
import { FormError, inputClass } from "../ui";

// "Celebrate on": another day for this year, e.g. the Saturday before.
// Empty means the date itself.
export function CelebrateForm({
  action,
  officialDate,
  celebrateOn,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  officialDate: string;
  celebrateOn: string | null;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Celebrate on</span>
        <input
          name="celebrate_on"
          type="date"
          defaultValue={celebrateOn ?? officialDate}
          className={inputClass}
        />
        <span className="text-xs text-zinc-500">Steps count back from this day, just this year. Set it back to the date itself to undo.</span>
      </label>
      <FormError message={state?.error} />
      <SubmitButton>Save day</SubmitButton>
    </form>
  );
}
