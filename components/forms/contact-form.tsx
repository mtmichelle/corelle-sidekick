"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/form";
import { FormActions } from "../form-actions";
import { Field, FormError, inputClass } from "../ui";
import { VisibilityField } from "../visibility-field";

type Contact = {
  name: string;
  relationship: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  visibility: "private" | "shared";
};

export function ContactForm({
  action,
  contact,
  showVisibility,
  partnerName,
  submitLabel,
  cancelHref,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  contact?: Contact;
  showVisibility: boolean;
  partnerName: string | null;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction] = useActionState(action, null);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="Name">
        <input name="name" required maxLength={120} defaultValue={contact?.name} className={inputClass} />
      </Field>
      <Field label="Relationship" hint="For example: Mom, coworker, Sam's sister">
        <input name="relationship" maxLength={80} defaultValue={contact?.relationship ?? ""} className={inputClass} />
      </Field>
      <Field label="Phone">
        <input name="phone" type="tel" maxLength={40} defaultValue={contact?.phone ?? ""} className={inputClass} />
      </Field>
      <Field label="Email">
        <input name="email" type="email" maxLength={200} defaultValue={contact?.email ?? ""} className={inputClass} />
      </Field>
      <Field label="Address">
        <textarea name="address" rows={3} maxLength={500} defaultValue={contact?.address ?? ""} className={inputClass} />
      </Field>
      {showVisibility && (
        <VisibilityField partnerName={partnerName} defaultValue={contact?.visibility ?? "private"} />
      )}
      <FormError message={state?.error} />
      <FormActions submitLabel={submitLabel} cancelHref={cancelHref} />
    </form>
  );
}
