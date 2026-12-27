import { describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const { friendlyError, integer, text, visibility } = await import("./form");

const form = (entries: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
};

describe("form helpers", () => {
  it("trims text and turns empty into null", () => {
    expect(text(form({ a: "  hi  " }), "a")).toBe("hi");
    expect(text(form({ a: "   " }), "a")).toBeNull();
    expect(text(form({}), "a")).toBeNull();
  });

  it("accepts only private or shared", () => {
    expect(visibility(form({ visibility: "shared" }))).toBe("shared");
    expect(visibility(form({ visibility: "public" }))).toBeNull();
    expect(visibility(form({}))).toBeNull();
  });

  it("reads whole numbers only", () => {
    expect(integer(form({ n: "14" }), "n")).toBe(14);
    expect(integer(form({ n: "1.5" }), "n")).toBeNull();
    expect(integer(form({ n: "-3" }), "n")).toBeNull();
  });

  it("never repeats the database's message", () => {
    const msg = friendlyError({ code: "23514" });
    expect(msg).not.toMatch(/violates|row|constraint/i);
    expect(friendlyError(null)).toBe("Something went wrong. Please try again.");
  });
});
