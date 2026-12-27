import { describe, expect, it } from "vitest";
import { formatMonthDay, isValidMonthDay } from "./dates";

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
