"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/form";
import { FormActions } from "../form-actions";
import { Field, FormError, inputClass } from "../ui";

type Step = { id: string; title: string; offset_days: number };

function StepRow({ id, title, days, removable }: { id: string; title?: string; days?: number; removable: boolean }) {
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
      <input
        name={`title_${id}`}
        aria-label="Step"
        maxLength={120}
        defaultValue={title}
        placeholder={removable ? undefined : "New step (optional)"}
        className={inputClass}
      />
      <div className="flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            name={`days_${id}`}
            type="number"
            inputMode="numeric"
            min={0}
            max={300}
            defaultValue={days}
            className={`${inputClass} w-24`}
          />
          <span>days before</span>
        </label>
        {removable && (
          <label className="flex items-center gap-2 text-sm text-red-700 dark:text-red-400">
            <input type="checkbox" name={`remove_${id}`} className="h-5 w-5" />
            Remove
          </label>
        )}
      </div>
    </li>
  );
}

// A template: its name and steps ("Buy gift, 14 days before").
export function TemplateForm({
  action,
  name,
  steps,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  name: string;
  steps: Step[];
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="Name">
        <input name="name" required maxLength={80} defaultValue={name} className={inputClass} />
      </Field>
      <ul className="flex flex-col gap-3">
        {steps.map((s) => (
          <StepRow key={s.id} id={s.id} title={s.title} days={s.offset_days} removable />
        ))}
      </ul>
      <h3 className="text-sm font-medium">Add steps</h3>
      <ul className="flex flex-col gap-3">
        {["new_0", "new_1", "new_2"].map((key) => (
          <StepRow key={key} id={key} removable={false} />
        ))}
      </ul>
      <label className="flex items-start gap-2">
        <input type="checkbox" name="apply_now" className="mt-1 h-5 w-5" />
        <span>
          Also update this year&apos;s tasks
          <span className="block text-xs text-zinc-500">
            Otherwise changes start next time. Finished tasks, ones you changed by hand, and steps changed on a
            particular occasion stay as they are.
          </span>
        </span>
      </label>
      <FormError message={state?.error} />
      <FormActions submitLabel="Save template" cancelHref="/templates" />
    </form>
  );
}

// Just a name, to start a new template.
export function NewTemplateForm({ action }: { action: (state: FormState, formData: FormData) => Promise<FormState> }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <Field label="New template">
        <input name="name" required maxLength={80} placeholder="For example: Anniversary" className={inputClass} />
      </Field>
      <FormError message={state?.error} />
      <button type="submit" className="self-start rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700">
        Create
      </button>
    </form>
  );
}
