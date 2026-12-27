"use client";

import { useActionState, useState } from "react";
import { formatDay } from "@/lib/dates";
import type { FormState } from "@/lib/form";
import { SubmitButton } from "../submit-button";
import { FormError, inputClass } from "../ui";

export type HolidayChoice = {
  occasion_id: string;
  title: string;
  in_usual_list: boolean;
  suggested_date: string | null;
};

// The holiday's date (typed in, if it has no rule) and an optional
// celebration day, which starts on the holiday's date until changed.
function DateFields({ h, year }: { h: HolidayChoice; year: number }) {
  const [date, setDate] = useState(h.suggested_date ?? "");
  const [celebrate, setCelebrate] = useState<string | null>(null);
  return (
    <>
      {h.suggested_date === null && (
        <label className="flex flex-col gap-1 text-sm">
          <span>Date in {year}</span>
          <input
            name={`date_${h.occasion_id}`}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            min={`${year}-01-01`}
            max={`${year}-12-31`}
            className={inputClass}
          />
        </label>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer py-1 text-zinc-600 dark:text-zinc-400">Celebrate on another day</summary>
        <input
          name={`celebrate_${h.occasion_id}`}
          type="date"
          // Same as the date means "on the day", so nothing extra is saved.
          value={celebrate ?? date}
          onChange={(e) => setCelebrate(e.target.value)}
          aria-label={`Celebrate ${h.title} on`}
          className={`${inputClass} mt-1`}
        />
        <span className="text-xs text-zinc-500">For example the Saturday before. Steps count back from it.</span>
      </details>
    </>
  );
}

// Setting up a year's holidays: the usual ones are ticked, each with its
// date. Confirming creates that year's plans.
export function HolidayYearForm({
  action,
  year,
  holidays,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  year: number;
  holidays: HolidayChoice[];
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {holidays.map((h) => (
          <li key={h.occasion_id} className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                name="pick"
                value={h.occasion_id}
                defaultChecked={h.in_usual_list}
                className="h-5 w-5"
              />
              <span className="flex flex-col">
                <span className="font-medium">{h.title}</span>
                <span className="text-sm text-zinc-600 dark:text-zinc-400">
                  {h.suggested_date ? formatDay(h.suggested_date) : "Enter the date below"}
                </span>
              </span>
            </label>
            <DateFields h={h} year={year} />
          </li>
        ))}
      </ul>
      <FormError message={state?.error} />
      <SubmitButton pendingText="Setting up…">Set up {year}</SubmitButton>
    </form>
  );
}

// "Add" for one holiday in a year that's already set up.
export function AddHolidayForm({
  action,
  year,
  holiday,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  year: number;
  holiday: HolidayChoice;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <DateFields h={holiday} year={year} />
      <FormError message={state?.error} />
      <button type="submit" className="self-start rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700">
        Add to {year}
      </button>
    </form>
  );
}
