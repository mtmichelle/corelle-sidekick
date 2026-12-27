"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/lib/form";
import { AssigneeField } from "../assignee-field";
import { FormActions } from "../form-actions";
import { Field, FormError, inputClass } from "../ui";
import { VisibilityField } from "../visibility-field";
import type { PickablePerson } from "./person-picker";

export type TaskValues = {
  title: string;
  notes: string | null;
  due_date: string;
  visibility: "private" | "shared";
  assignee_id: string | null;
  contact_id: string | null;
};

// Adding or editing a task. lockedDetails: the person and who can see it
// can't be changed here (the task comes from an occasion, or your partner
// added it), so they aren't shown.
export function TaskForm({
  action,
  task,
  people,
  meId,
  partner,
  canChangeVisibility,
  lockedDetails,
  submitLabel,
  cancelHref,
  defaultDueDate,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  task?: TaskValues;
  people: PickablePerson[];
  meId: string;
  partner: { id: string; name: string } | null;
  canChangeVisibility: boolean;
  lockedDetails?: boolean;
  submitLabel: string;
  cancelHref: string;
  defaultDueDate: string;
}) {
  const [state, formAction] = useActionState(action, null);
  const [contactId, setContactId] = useState(task?.contact_id ?? "");
  const [chosen, setChosen] = useState<"private" | "shared">(task?.visibility ?? "private");
  const person = people.find((p) => p.id === contactId);
  const privateContact = person?.visibility === "private";
  const isPrivate = privateContact || chosen === "private";

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="Task">
        <input name="title" required maxLength={200} defaultValue={task?.title} className={inputClass} />
      </Field>
      <Field label="Notes (optional)" hint="Anything useful: a phone number, an idea, what you decided.">
        <textarea name="notes" rows={3} maxLength={2000} defaultValue={task?.notes ?? ""} className={inputClass} />
      </Field>
      <Field label="Do by">
        <input
          name="due_date"
          type="date"
          required
          defaultValue={task?.due_date ?? defaultDueDate}
          className={inputClass}
        />
      </Field>
      {!lockedDetails && (
        <Field label="Person (optional)">
          <select
            name="contact_id"
            value={contactId}
            onChange={(e) => setContactId(e.target.value)}
            className={inputClass}
          >
            <option value="">No one in particular</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {canChangeVisibility && !lockedDetails ? (
        <VisibilityField
          // Re-mount when the person changes, so the radios reset cleanly.
          key={privateContact ? "private-contact" : "choice"}
          partnerName={partner?.name ?? null}
          defaultValue={chosen}
          privateContact={privateContact}
          itemLabel="task"
          keep={task && privateContact ? task.visibility : undefined}
          onChange={setChosen}
        />
      ) : (
        <input type="hidden" name="visibility" value={task?.visibility ?? "private"} />
      )}
      <AssigneeField
        key={isPrivate ? "private" : "shared"}
        meId={meId}
        partner={partner}
        isPrivate={isPrivate}
        defaultValue={task?.assignee_id ?? null}
      />
      <FormError message={state?.error} />
      <FormActions submitLabel={submitLabel} cancelHref={cancelHref} />
    </form>
  );
}
