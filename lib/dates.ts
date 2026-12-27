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
