"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/lib/form";
import { FormActions } from "../form-actions";
import { Field, FormError, inputClass } from "../ui";
import { VisibilityField } from "../visibility-field";
import { PersonPicker, type PickablePerson } from "./person-picker";

export function GiftForm({
  action,
  people,
  contactId,
  partnerContactId,
  gift,
  contactVisibility,
  partnerName,
  submitLabel,
  cancelHref,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  people?: PickablePerson[];
  contactId?: string;
  // The contact standing for my partner: gift ideas for them are always private.
  partnerContactId: string | null;
  gift?: { idea: string; link: string | null; visibility: "private" | "shared" };
  // When editing (no picker): whether the gift idea's contact is private.
  contactVisibility?: "private" | "shared";
  partnerName: string | null;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction] = useActionState(action, null);
  const [selected, setSelected] = useState(contactId ?? "");
  const forPartner = partnerContactId !== null && selected === partnerContactId;
  const person = people?.find((p) => p.id === selected);
  const privateContact = (person?.visibility ?? contactVisibility) === "private";

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {people && (
        <PersonPicker
          people={people}
          selectedId={contactId}
          fixed={Boolean(contactId)}
          onChange={setSelected}
        />
      )}
      <Field label="Gift idea">
        <input name="idea" required maxLength={200} defaultValue={gift?.idea} className={inputClass} />
      </Field>
      <Field label="Link (optional)">
        <input
          name="link"
          type="url"
          maxLength={2000}
          placeholder="https://"
          defaultValue={gift?.link ?? ""}
          className={inputClass}
        />
      </Field>
      <VisibilityField
        partnerName={partnerName}
        defaultValue={gift?.visibility}
        locked={forPartner ? `Gift ideas for ${partnerName ?? "your partner"} are always private.` : undefined}
        privateContact={privateContact}
        itemLabel="gift idea"
        keep={gift?.visibility}
      />
      <FormError message={state?.error} />
      <FormActions submitLabel={submitLabel} cancelHref={cancelHref} />
    </form>
  );
}
