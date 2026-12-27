"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/lib/form";
import { AssigneeField } from "../assignee-field";
import { FormActions } from "../form-actions";
import { Field, FormError, inputClass } from "../ui";
import { VisibilityField } from "../visibility-field";

export type OccasionValues = {
  title: string;
  template_id: string | null;
  visibility: "private" | "shared";
  default_assignee_id: string | null;
  in_usual_list?: boolean;
  event_date?: string | null;
};

// Planning a person's date or an event, and an occasion's settings.
//
// visibilityMode: "choose" (the owner picks), "private-contact" (the person
// is private, so the plan is), "partner" (plans for your partner's dates are
// always private), or "fixed" (not the owner: shown, not changeable).
export function OccasionForm({
  action,
  values,
  kind,
  importantDateId,
  templates,
  meId,
  partner,
  visibilityMode,
  submitLabel,
  cancelHref,
  minDate,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  values: OccasionValues;
  kind: "date" | "holiday" | "event";
  importantDateId?: string;
  templates: { id: string; name: string }[];
  meId: string;
  partner: { id: string; name: string } | null;
  visibilityMode: "choose" | "private-contact" | "partner" | "fixed";
  submitLabel: string;
  cancelHref: string;
  minDate?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  const [chosen, setChosen] = useState(values.visibility);
  const isPrivate =
    visibilityMode === "private-contact" || visibilityMode === "partner" || chosen === "private";

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {importantDateId && <input type="hidden" name="important_date_id" value={importantDateId} />}
      <Field label="Name">
        <input name="title" required maxLength={120} defaultValue={values.title} className={inputClass} />
      </Field>
      {kind === "event" && (
        <Field label="Date">
          <input
            name="event_date"
            type="date"
            required
            min={minDate}
            defaultValue={values.event_date ?? ""}
            className={inputClass}
          />
        </Field>
      )}
      <Field label="Steps" hint="The checklist and timing to use. You can adjust steps for this occasion afterwards.">
        <select name="template_id" required defaultValue={values.template_id ?? ""} className={inputClass}>
          <option value="" disabled>
            Choose…
          </option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </Field>
      {kind === "holiday" && (
        <label className="flex items-center gap-2">
          <input type="checkbox" name="in_usual_list" defaultChecked={values.in_usual_list} className="h-4 w-4" />
          <span>One of our usual holidays (ticked when setting up a year)</span>
        </label>
      )}
      {visibilityMode === "choose" && (
        <VisibilityField
          partnerName={partner?.name ?? null}
          defaultValue={values.visibility}
          itemLabel="plan"
          onChange={setChosen}
        />
      )}
      {visibilityMode === "private-contact" && (
        <VisibilityField partnerName={partner?.name ?? null} privateContact itemLabel="plan" keep={importantDateId ? undefined : "private"} />
      )}
      {visibilityMode === "partner" && (
        <VisibilityField
          partnerName={partner?.name ?? null}
          locked={`Plans for ${partner?.name ?? "your partner"}'s dates are always private, so they stay a surprise.`}
        />
      )}
      {visibilityMode === "fixed" && (
        <p className="text-sm text-zinc-500">
          {values.visibility === "shared"
            ? `Shared with ${partner?.name ?? "your partner"}.`
            : "Only you can see this."}{" "}
          Only the person who added it can change that.
        </p>
      )}
      <AssigneeField
        key={isPrivate ? "private" : "shared"}
        meId={meId}
        partner={partner}
        isPrivate={isPrivate}
        defaultValue={values.default_assignee_id}
        label="Steps are for"
      />
      <FormError message={state?.error} />
      <FormActions submitLabel={submitLabel} cancelHref={cancelHref} />
    </form>
  );
}
