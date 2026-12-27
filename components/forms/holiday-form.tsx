"use client";

import { useActionState, useState } from "react";
import { MONTHS } from "@/lib/dates";
import type { FormState } from "@/lib/form";
import { FormActions } from "../form-actions";
import { Field, FormError, inputClass } from "../ui";
import { VisibilityField } from "../visibility-field";

// A new holiday: on the same date every year, or a different date each year
// that's typed in when setting up the year. Nothing is ever guessed.
export function HolidayForm({
  action,
  templates,
  defaultTemplateId,
  partnerName,
  year,
  cancelHref,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  templates: { id: string; name: string }[];
  defaultTemplateId: string | null;
  partnerName: string | null;
  year: number | null;
  cancelHref: string;
}) {
  const [state, formAction] = useActionState(action, null);
  const [when, setWhen] = useState<"fixed" | "manual">("fixed");

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {year !== null && <input type="hidden" name="year" value={year} />}
      <Field label="Name">
        <input name="title" required maxLength={120} className={inputClass} />
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">When is it?</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name="when" value="fixed" checked={when === "fixed"} onChange={() => setWhen("fixed")} className="h-4 w-4" />
          <span>Same date every year</span>
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="when" value="manual" checked={when === "manual"} onChange={() => setWhen("manual")} className="h-4 w-4" />
          <span>A different date each year (enter it when setting up the year)</span>
        </label>
      </fieldset>
      {when === "fixed" && (
        <div className="grid grid-cols-[2fr_1fr] gap-3">
          <Field label="Month">
            <select name="month" required defaultValue="" className={inputClass}>
              <option value="" disabled>
                Choose…
              </option>
              {MONTHS.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Day">
            <input name="day" type="number" inputMode="numeric" min={1} max={31} required className={inputClass} />
          </Field>
        </div>
      )}
      <Field label="Steps">
        <select name="template_id" required defaultValue={defaultTemplateId ?? ""} className={inputClass}>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </Field>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="in_usual_list" defaultChecked className="h-4 w-4" />
        <span>Add to our usual holidays (ticked each year)</span>
      </label>
      <VisibilityField partnerName={partnerName} defaultValue="shared" itemLabel="holiday" />
      <FormError message={state?.error} />
      <FormActions submitLabel="Add holiday" cancelHref={cancelHref} />
    </form>
  );
}
