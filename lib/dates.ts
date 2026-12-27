// Date-only helpers. Birthdays and holidays are month/day/(year) numbers,
// never Date objects, so no timezone can ever shift them.

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export const DATE_KINDS = {
  birthday: "Birthday",
  anniversary: "Anniversary",
  other: "Other",
} as const;

export type DateKind = keyof typeof DATE_KINDS;

// "March 14" or "March 14, 1958".
export function formatMonthDay(month: number, day: number, year?: number | null) {
  const name = MONTHS[month - 1];
  if (!name) throw new Error(`Invalid month: ${month}`);
  return year ? `${name} ${day}, ${year}` : `${name} ${day}`;
}

function isLeapYear(year: number) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

// Whether month/day/(year) is a real calendar date. Without a year, Feb 29 is
// allowed. Mirrors the database check, so forms can explain problems early.
export function isValidMonthDay(month: number, day: number, year?: number | null) {
  if (!Number.isInteger(month) || month < 1 || month > 12) return false;
  if (!Number.isInteger(day) || day < 1) return false;
  if (year != null && (!Number.isInteger(year) || year < 1900 || year > 2100)) return false;
  const daysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (day > daysInMonth) return false;
  if (month === 2 && day === 29 && year != null && !isLeapYear(year)) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Calendar days as "YYYY-MM-DD" text, the way the database sends them.
// Arithmetic is done in UTC so no timezone or daylight saving can shift a day.

const DAY_MS = 24 * 60 * 60 * 1000;

const toUtc = (iso: string) => new Date(`${iso}T00:00:00Z`);

// Today in a timezone such as "America/Los_Angeles".
export function todayIn(timeZone: string, now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(iso: string, days: number): string {
  return new Date(toUtc(iso).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / DAY_MS);
}

export const isIsoDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(toUtc(value).getTime()) && toUtc(value).toISOString().startsWith(value);

// "Sat, Feb 12", or with the year: "Sat, Feb 12, 2028".
export function formatDay(iso: string, withYear = false): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(toUtc(iso));
}

// "Today", "Tomorrow", "In 3 days", "2 days ago", else the day itself.
export function relativeDay(iso: string, today: string): string {
  const diff = daysBetween(today, iso);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return `In ${diff} days`;
  if (diff < -1 && diff > -7) return `${-diff} days ago`;
  return formatDay(iso, iso.slice(0, 4) !== today.slice(0, 4));
}

const ORDINALS = ["", "First", "Second", "Third", "Fourth", "Fifth"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// How a holiday's date is worked out, in words.
export function describeHolidayRule(h: {
  holiday_rule: "fixed" | "nth_weekday" | "easter" | "manual" | null;
  rule_month: number | null;
  rule_day: number | null;
  rule_weekday: number | null;
  rule_nth: number | null;
}): string {
  switch (h.holiday_rule) {
    case "fixed":
      return `Every year on ${formatMonthDay(h.rule_month!, h.rule_day!)}`;
    case "nth_weekday": {
      const which = h.rule_nth === -1 ? "Last" : ORDINALS[h.rule_nth!];
      return `${which} ${WEEKDAYS[h.rule_weekday!]} of ${MONTHS[h.rule_month! - 1]}`;
    }
    case "easter":
      return "Easter Sunday (Western), worked out each year";
    default:
      return "Date entered each year";
  }
}

// month/day in a year as "YYYY-MM-DD". Feb 29 in other years falls on
// Feb 28, or Mar 1 if chosen. Matches the database's month_day_in_year.
export function monthDayInYear(month: number, day: number, year: number, leap: "feb28" | "mar1" = "feb28"): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  if (month === 2 && day === 29 && !isLeapYear(year)) {
    return leap === "mar1" ? `${year}-03-01` : `${year}-02-28`;
  }
  return `${year}-${pad(month)}-${pad(day)}`;
}

// The next time a yearly date comes round, today included.
export function nextMonthDay(month: number, day: number, today: string, leap: "feb28" | "mar1" = "feb28"): string {
  const year = Number(today.slice(0, 4));
  const thisYear = monthDayInYear(month, day, year, leap);
  return thisYear >= today ? thisYear : monthDayInYear(month, day, year + 1, leap);
}

// When a task should be done, for task lists: "Do by: Today",
// "Do by: Tomorrow", "Do by: Thursday" (this week), "Do by: Fri, Feb 12",
// or, if it's passed, "Was due: Mon, Jan 4".
export function doByLabel(iso: string, today: string): string {
  const diff = daysBetween(today, iso);
  const withYear = iso.slice(0, 4) !== today.slice(0, 4);
  if (diff < 0) return `Was due: ${diff === -1 ? "Yesterday" : formatDay(iso, withYear)}`;
  if (diff === 0) return "Do by: Today";
  if (diff === 1) return "Do by: Tomorrow";
  if (diff < 7) {
    return `Do by: ${new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long" }).format(toUtc(iso))}`;
  }
  return `Do by: ${formatDay(iso, withYear)}`;
}
