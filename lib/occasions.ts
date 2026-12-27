import "server-only";
import { notFound } from "next/navigation";
import { getHouseholdView, requireUserId } from "@/lib/auth";
import { addDays, todayIn } from "@/lib/dates";
import { isUuid } from "@/lib/ids";

// Reads for occasions, templates and holidays. Every query runs as the
// signed-in user, so RLS decides what comes back.

const OCCASION_COLUMNS =
  "id, title, kind, visibility, owner_id, template_id, default_assignee_id, in_usual_list, event_date, holiday_rule, rule_month, rule_day, rule_weekday, rule_nth, important_date:important_dates(id, kind, label, month, day, leap_day_rule, contact:contacts(id, name, visibility, represents_user_id))";

type Occurrence = { occasion_id: string; cycle: number; date: string; celebrate_on: string | null };

// The next occurrence on or after today, by the day it's celebrated.
function nextOf(occurrences: Occurrence[], occasionId: string, today: string) {
  return occurrences
    .filter((o) => o.occasion_id === occasionId && (o.celebrate_on ?? o.date) >= today)
    .sort((a, b) => (a.celebrate_on ?? a.date).localeCompare(b.celebrate_on ?? b.date))[0];
}

export async function listOccasions() {
  const [view, { supabase }] = await Promise.all([getHouseholdView(), requireUserId()]);
  const today = todayIn(view.me.timezone);
  const [occasions, occurrences] = await Promise.all([
    supabase.from("occasions").select(OCCASION_COLUMNS).is("deleted_at", null).order("title"),
    // Celebration days are within 60 days of the date, so this catches all
    // upcoming ones.
    supabase.from("occurrences").select("occasion_id, cycle, date, celebrate_on").gte("date", addDays(today, -60)),
  ]);
  if (occasions.error || occurrences.error) throw new Error("Could not load occasions.");
  return {
    today,
    view,
    occasions: occasions.data.map((o) => ({ ...o, next: nextOf(occurrences.data, o.id, today) })),
  };
}

// One occasion with what its page needs, or a 404 (missing and hidden look
// the same).
export async function getOccasion(id: string) {
  if (!isUuid(id)) notFound();
  const [view, { supabase }] = await Promise.all([getHouseholdView(), requireUserId()]);
  const { data: occasion } = await supabase
    .from("occasions")
    .select(OCCASION_COLUMNS)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!occasion) notFound();

  const today = todayIn(view.me.timezone);
  const [templates, steps, overrides, occurrences, years] = await Promise.all([
    supabase.from("templates").select("id, name").order("name"),
    occasion.template_id
      ? supabase
          .from("template_steps")
          .select("id, title, offset_days, position")
          .eq("template_id", occasion.template_id)
          .order("offset_days", { ascending: false })
          .order("position")
      : Promise.resolve({ data: [], error: null }),
    supabase.from("occasion_steps").select("template_step_id, enabled, title, offset_days").eq("occasion_id", id),
    supabase
      .from("occurrences")
      .select("id, occasion_id, cycle, date, celebrate_on")
      .eq("occasion_id", id)
      .gte("date", addDays(today, -60))
      .order("date"),
    supabase.from("holiday_years").select("year"),
  ]);
  if (templates.error || steps.error || overrides.error || occurrences.error || years.error) {
    throw new Error("Could not load this occasion.");
  }

  // Each template step with this occasion's changes applied.
  const effectiveSteps = steps.data.map((s) => {
    const o = overrides.data.find((x) => x.template_step_id === s.id);
    return {
      id: s.id,
      templateTitle: s.title,
      templateDays: s.offset_days,
      enabled: o?.enabled ?? true,
      title: o?.title ?? s.title,
      days: o?.offset_days ?? s.offset_days,
    };
  });

  return {
    view,
    today,
    occasion,
    templates: templates.data,
    steps: effectiveSteps,
    occurrences: occurrences.data.filter((o) => (o.celebrate_on ?? o.date) >= today),
    holidayYears: years.data.map((y) => y.year),
  };
}

// Which of these important dates already have a plan the user can see.
export async function plansForDates(dateIds: string[]): Promise<Map<string, string>> {
  if (dateIds.length === 0) return new Map();
  const { supabase } = await requireUserId();
  const { data, error } = await supabase
    .from("occasions")
    .select("id, important_date_id")
    .in("important_date_id", dateIds)
    .is("deleted_at", null);
  if (error) throw new Error("Could not load plans.");
  return new Map(data.map((o) => [o.important_date_id!, o.id]));
}

// An important date to plan for, with its person (404 if not visible).
export async function getDateToPlan(dateId: string) {
  if (!isUuid(dateId)) notFound();
  const { supabase } = await requireUserId();
  const { data } = await supabase
    .from("important_dates")
    .select("id, kind, label, month, day, contact:contacts(id, name, visibility, represents_user_id)")
    .eq("id", dateId)
    .maybeSingle();
  if (!data?.contact) notFound();
  return { ...data, contact: data.contact };
}

export async function listTemplates() {
  const { supabase } = await requireUserId();
  const { data, error } = await supabase
    .from("templates")
    .select("id, name, template_steps(id, title, offset_days, position)")
    .order("name");
  if (error) throw new Error("Could not load templates.");
  return data;
}

export async function getTemplate(id: string) {
  if (!isUuid(id)) notFound();
  const { supabase } = await requireUserId();
  const { data } = await supabase
    .from("templates")
    .select("id, name, template_steps(id, title, offset_days, position)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const steps = [...data.template_steps].sort((a, b) => b.offset_days - a.offset_days || a.position - b.position);
  return { ...data, template_steps: steps };
}

// The household's holidays and their dates in a year, for the setup screen.
export async function getHolidayYear(year: number) {
  const [view, { supabase }] = await Promise.all([getHouseholdView(), requireUserId()]);
  const [holidays, years] = await Promise.all([
    supabase.rpc("holiday_dates", { target_year: year }),
    supabase.from("holiday_years").select("year").eq("year", year),
  ]);
  if (holidays.error || years.error) throw new Error("Could not load holidays.");
  return { view, holidays: holidays.data, isSetUp: years.data.length > 0, today: todayIn(view.me.timezone) };
}
