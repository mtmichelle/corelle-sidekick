"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/lib/form";
import { FormActions } from "../form-actions";
import { Field, FormError, inputClass } from "../ui";
import { VisibilityField } from "../visibility-field";
import { PersonPicker, type PickablePerson } from "./person-picker";

export function NoteForm({
  action,
  people,
  contactId,
  note,
  contactVisibility,
  partnerName,
  submitLabel,
  cancelHref,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  people?: PickablePerson[];
  contactId?: string;
  note?: { body: string; visibility: "private" | "shared" };
  // When editing (no picker): whether the note's contact is private.
  contactVisibility?: "private" | "shared";
  partnerName: string | null;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction] = useActionState(action, null);
  const [selected, setSelected] = useState(contactId ?? "");
  const person = people?.find((p) => p.id === selected);
  const privateContact = (person?.visibility ?? contactVisibility) === "private";

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {people && (
        <PersonPicker people={people} selectedId={contactId} fixed={Boolean(contactId)} onChange={setSelected} />
      )}
      <Field label="Note">
        <textarea name="body" rows={5} required maxLength={5000} defaultValue={note?.body} className={inputClass} />
      </Field>
      <VisibilityField
        partnerName={partnerName}
        defaultValue={note?.visibility ?? "private"}
        privateContact={privateContact}
        itemLabel="note"
        keep={note?.visibility}
      />
      <FormError message={state?.error} />
      <FormActions submitLabel={submitLabel} cancelHref={cancelHref} />
    </form>
  );
}
