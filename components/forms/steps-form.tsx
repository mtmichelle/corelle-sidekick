"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/form";
import { SubmitButton } from "../submit-button";
import { FormError, inputClass } from "../ui";

export type EditableStep = {
  id: string;
  templateTitle: string;
  templateDays: number;
  enabled: boolean;
  title: string;
  days: number;
};

// This occasion's steps: turn each on or off, rename it, or change how many
// days before it's due. Changes apply from next time, or to this year's
// unfinished tasks too if ticked.
export function StepsForm({
  action,
  steps,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  steps: EditableStep[];
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {steps.map((step) => (
          <li key={step.id} className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name={`enabled_${step.id}`} defaultChecked={step.enabled} className="h-5 w-5" />
              <span>Use this step</span>
            </label>
            <input
              name={`title_${step.id}`}
              aria-label="Step"
              maxLength={120}
              defaultValue={step.title}
              placeholder={step.templateTitle}
              className={inputClass}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                name={`days_${step.id}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={300}
                defaultValue={step.days}
                className={`${inputClass} w-24`}
              />
              <span>days before{step.days === 0 ? " (on the day)" : ""}</span>
            </label>
            {(step.title !== step.templateTitle || step.days !== step.templateDays) && (
              <p className="text-xs text-zinc-500">
                Template: {step.templateTitle}, {step.templateDays} days before
              </p>
            )}
          </li>
        ))}
      </ul>
      <label className="flex items-start gap-2">
        <input type="checkbox" name="apply_now" className="mt-1 h-5 w-5" />
        <span>
          Also update this year&apos;s tasks
          <span className="block text-xs text-zinc-500">
            Otherwise changes start next time. Finished tasks and ones you changed by hand stay as they are.
          </span>
        </span>
      </label>
      <FormError message={state?.error} />
      <SubmitButton>Save steps</SubmitButton>
    </form>
  );
}
