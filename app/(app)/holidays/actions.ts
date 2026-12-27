"use server";

import { redirect } from "next/navigation";
import { requireUserId } from "@/lib/auth";
import { daysBetween, isValidMonthDay } from "@/lib/dates";
import { friendlyError, integer, isoDate, refreshAll, text, visibility, type FormState } from "@/lib/form";
import { isUuid } from "@/lib/ids";

const validYear = (year: number) => Number.isInteger(year) && year >= 2000 && year <= 2100;

type Holiday = { occasion_id: string; title: string; suggested_date: string | null };

// Checks one holiday's dates from the form. Returns the pick to send, or a
// message naming the holiday.
function readPick(
  h: Holiday,
  year: number,
  formData: FormData,
): { pick: { occasion_id: string; date?: string; celebrate_on?: string } } | { error: string } {
  let date = h.suggested_date;
  if (date === null) {
    date = isoDate(formData, `date_${h.occasion_id}`);
    if (!date || !date.startsWith(`${year}-`)) return { error: `Enter the date of ${h.title} in ${year}.` };
  }
  const celebrate = isoDate(formData, `celebrate_${h.occasion_id}`);
  if (text(formData, `celebrate_${h.occasion_id}`) && !celebrate) return { error: `Check the day for ${h.title}.` };
  if (celebrate && Math.abs(daysBetween(date, celebrate)) > 60) {
    return { error: `${h.title}: choose a celebration day within 60 days of the date.` };
  }
  return {
    pick: {
      occasion_id: h.occasion_id,
      ...(h.suggested_date === null ? { date } : {}),
      ...(celebrate && celebrate !== date ? { celebrate_on: celebrate } : {}),
    },
  };
}

async function holidaysFor(year: number) {
  const { supabase } = await requireUserId();
  const { data } = await supabase.rpc("holiday_dates", { target_year: year });
  return { supabase, holidays: data ?? [] };
}

// Confirm the ticked holidays for a year. Nothing is planned until this runs.
export async function setUpHolidayYear(year: number, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!validYear(year)) return { error: "Choose a year between 2000 and 2100." };
  const ticked = new Set(formData.getAll("pick").map(String));
  const { supabase, holidays } = await holidaysFor(year);

  const picks = [];
  for (const h of holidays) {
    if (!ticked.has(h.occasion_id) || h.set_up) continue;
    const result = readPick(h, year, formData);
    if ("error" in result) return result;
    picks.push(result.pick);
  }

  const { error } = await supabase.rpc("set_up_holiday_year", { target_year: year, picks });
  if (error) return { error: friendlyError(error, "One of those holidays isn't available any more.") };
  await supabase.rpc("generate_tasks");
  refreshAll();
  redirect(`/holidays/${year}`);
}

// Add one more holiday to a year that's already set up.
export async function addHolidayToYear(
  occasionId: string,
  year: number,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!validYear(year) || !isUuid(occasionId)) return { error: "That holiday isn't available any more." };
  const { supabase, holidays } = await holidaysFor(year);
  const h = holidays.find((x) => x.occasion_id === occasionId);
  if (!h) return { error: "That holiday isn't available any more." };
  const result = readPick(h, year, formData);
  if ("error" in result) return result;

  const { error } = await supabase.rpc("add_holiday_to_year", {
    target_id: occasionId,
    target_year: year,
    ...(result.pick.date ? { typed_date: result.pick.date } : {}),
    ...(result.pick.celebrate_on ? { celebrate_on: result.pick.celebrate_on } : {}),
  });
  if (error) return { error: friendlyError(error, "That holiday isn't available any more.") };
  await supabase.rpc("generate_tasks");
  refreshAll();
  redirect(`/holidays/${year}`);
}

// A new holiday: on the same date every year, or typed in each year.
export async function createHoliday(_prev: FormState, formData: FormData): Promise<FormState> {
  const title = text(formData, "title");
  const when = formData.get("when");
  const templateId = text(formData, "template_id");
  const vis = visibility(formData);
  const year = integer(formData, "year");
  if (!title) return { error: "Enter the holiday's name." };
  if (when !== "fixed" && when !== "manual") return { error: "Choose when it is." };
  if (!templateId || !isUuid(templateId)) return { error: "Choose a template." };
  if (!vis) return { error: "Choose who can see this." };

  let month: number | null = null;
  let day: number | null = null;
  if (when === "fixed") {
    month = integer(formData, "month");
    day = integer(formData, "day");
    if (month === null || day === null || !isValidMonthDay(month, day)) return { error: "Choose a month and day." };
    if (month === 2 && day === 29) return { error: "Choose a date that happens every year." };
  }

  const { supabase, userId } = await requireUserId();
  const { error } = await supabase.from("occasions").insert({
    kind: "holiday",
    title,
    holiday_rule: when,
    rule_month: month,
    rule_day: day,
    in_usual_list: formData.get("in_usual_list") === "on",
    template_id: templateId,
    visibility: vis,
    default_assignee_id: vis === "private" ? userId : null,
  });
  if (error) return { error: friendlyError(error) };

  refreshAll();
  redirect(year !== null && validYear(year) ? `/holidays/${year}` : "/occasions");
}
