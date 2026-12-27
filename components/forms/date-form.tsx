"use client";

import { useActionState, useState } from "react";
import { DATE_KINDS, MONTHS } from "@/lib/dates";
import type { FormState } from "@/lib/form";
import { FormActions } from "../form-actions";
import { Field, FormError, inputClass } from "../ui";

type DateValues = {
  kind: keyof typeof DATE_KINDS;
  label: string | null;
  month: number;
  day: number;
  year: number | null;
  leap_day_rule?: "feb28" | "mar1";
};

export function DateForm({
  action,
  date,
  submitLabel,
  cancelHref,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  date?: DateValues;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction] = useActionState(action, null);
  const [month, setMonth] = useState(String(date?.month ?? ""));
  const [day, setDay] = useState(String(date?.day ?? ""));
  const isLeapDay = month === "2" && day === "29";

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="Kind">
        <select name="kind" defaultValue={date?.kind ?? "birthday"} className={inputClass}>
          {Object.entries(DATE_KINDS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Label (optional)" hint="For example: Wedding anniversary, Name day">
        <input name="label" maxLength={80} defaultValue={date?.label ?? ""} className={inputClass} />
      </Field>
      <div className="grid grid-cols-[2fr_1fr] gap-3">
        <Field label="Month">
          <select name="month" required value={month} onChange={(e) => setMonth(e.target.value)} className={inputClass}>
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
          <input
            name="day"
            type="number"
            inputMode="numeric"
            min={1}
            max={31}
            required
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className={inputClass}
          />
        </Field>
      </div>
      {isLeapDay ? (
        <Field label="In years without February 29">
          <select name="leap_day_rule" defaultValue={date?.leap_day_rule ?? "feb28"} className={inputClass}>
            <option value="feb28">Celebrate on February 28</option>
            <option value="mar1">Celebrate on March 1</option>
          </select>
        </Field>
      ) : (
        <input type="hidden" name="leap_day_rule" value="feb28" />
      )}
      <Field label="Year (optional)" hint="Leave empty if you don't know it">
        <input
          name="year"
          type="number"
          inputMode="numeric"
          min={1900}
          max={2100}
          defaultValue={date?.year ?? ""}
          className={inputClass}
        />
      </Field>
      <FormError message={state?.error} />
      <FormActions submitLabel={submitLabel} cancelHref={cancelHref} />
    </form>
  );
}
