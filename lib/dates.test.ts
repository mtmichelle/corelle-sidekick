import { describe, expect, it } from "vitest";
import {
  addDays,
  daysBetween,
  doByLabel,
  formatDay,
  formatMonthDay,
  isIsoDate,
  isValidMonthDay,
  nextMonthDay,
  relativeDay,
  todayIn,
} from "./dates";

describe("formatMonthDay", () => {
  it("formats with and without a year", () => {
    expect(formatMonthDay(3, 14)).toBe("March 14");
    expect(formatMonthDay(3, 14, 1958)).toBe("March 14, 1958");
    expect(formatMonthDay(12, 31, null)).toBe("December 31");
  });

  it("rejects an impossible month", () => {
    expect(() => formatMonthDay(13, 1)).toThrow();
  });
});

describe("isValidMonthDay", () => {
  it("accepts real dates and rejects impossible ones", () => {
    expect(isValidMonthDay(1, 31)).toBe(true);
    expect(isValidMonthDay(4, 31)).toBe(false);
    expect(isValidMonthDay(2, 30)).toBe(false);
    expect(isValidMonthDay(0, 1)).toBe(false);
    expect(isValidMonthDay(1, 0)).toBe(false);
  });

  it("allows Feb 29 without a year or in a leap year only", () => {
    expect(isValidMonthDay(2, 29)).toBe(true);
    expect(isValidMonthDay(2, 29, 2024)).toBe(true);
    expect(isValidMonthDay(2, 29, 2000)).toBe(true);
    expect(isValidMonthDay(2, 29, 1900)).toBe(false);
    expect(isValidMonthDay(2, 29, 2023)).toBe(false);
  });

  it("limits the year to 1900-2100", () => {
    expect(isValidMonthDay(5, 5, 1899)).toBe(false);
    expect(isValidMonthDay(5, 5, 2101)).toBe(false);
  });
});

describe("calendar day helpers", () => {
  it("todayIn uses the person's timezone", () => {
    // 2027-01-01 05:00 UTC is still New Year's Eve in Los Angeles.
    const instant = new Date("2027-01-01T05:00:00Z");
    expect(todayIn("America/Los_Angeles", instant)).toBe("2026-12-31");
    expect(todayIn("Europe/London", instant)).toBe("2027-01-01");
  });

  it("addDays and daysBetween cross months, years and daylight saving", () => {
    expect(addDays("2027-03-13", 1)).toBe("2027-03-14");
    expect(addDays("2027-12-31", 1)).toBe("2028-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(daysBetween("2027-03-01", "2027-03-31")).toBe(30);
  });

  it("isIsoDate rejects dates that don't exist", () => {
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2027-02-29")).toBe(false);
    expect(isIsoDate("2027-2-1")).toBe(false);
  });

  it("formats days and relative days", () => {
    expect(formatDay("2028-02-12")).toBe("Sat, Feb 12");
    expect(relativeDay("2027-01-10", "2027-01-10")).toBe("Today");
    expect(relativeDay("2027-01-13", "2027-01-10")).toBe("In 3 days");
    expect(relativeDay("2027-01-08", "2027-01-10")).toBe("2 days ago");
    expect(relativeDay("2028-01-20", "2027-01-10")).toBe("Thu, Jan 20, 2028");
  });
});

describe("nextMonthDay", () => {
  it("is this year's date if it hasn't passed, else next year's", () => {
    expect(nextMonthDay(3, 14, "2027-03-14")).toBe("2027-03-14");
    expect(nextMonthDay(3, 14, "2027-03-15")).toBe("2028-03-14");
  });

  it("follows the Feb 29 rule", () => {
    expect(nextMonthDay(2, 29, "2027-01-01")).toBe("2027-02-28");
    expect(nextMonthDay(2, 29, "2027-01-01", "mar1")).toBe("2027-03-01");
    expect(nextMonthDay(2, 29, "2027-03-02")).toBe("2028-02-29");
  });
});

describe("doByLabel", () => {
  const today = "2027-01-10"; // a Sunday
  it.each([
    ["2027-01-10", "Do by: Today"],
    ["2027-01-11", "Do by: Tomorrow"],
    ["2027-01-14", "Do by: Thursday"],
    ["2027-02-12", "Do by: Fri, Feb 12"],
    ["2028-01-20", "Do by: Thu, Jan 20, 2028"],
    ["2027-01-09", "Was due: Yesterday"],
    ["2027-01-04", "Was due: Mon, Jan 4"],
  ])("%s → %s", (due, label) => {
    expect(doByLabel(due, today)).toBe(label);
  });
});
