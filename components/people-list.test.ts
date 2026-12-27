import { describe, expect, it } from "vitest";
import { filterPeople, type PersonRow } from "./people-list";

const people: PersonRow[] = [
  { id: "1", name: "Linda Rivera", subtitle: "Alex's mom", visibility: "shared" },
  { id: "2", name: "Jamie Chen", subtitle: "Coworker", visibility: "private" },
  { id: "3", name: "Sam", subtitle: "Your partner", visibility: "shared" },
];
const names = (rows: PersonRow[]) => rows.map((p) => p.name);

describe("filterPeople", () => {
  it("shows everyone with no search and All selected", () => {
    expect(names(filterPeople(people, "", "all"))).toEqual(["Linda Rivera", "Jamie Chen", "Sam"]);
  });

  it("matches name or relationship, ignoring case and spaces around", () => {
    expect(names(filterPeople(people, "  RIVERA ", "all"))).toEqual(["Linda Rivera"]);
    expect(names(filterPeople(people, "cowork", "all"))).toEqual(["Jamie Chen"]);
    expect(names(filterPeople(people, "partner", "all"))).toEqual(["Sam"]);
  });

  it("filters by visibility", () => {
    expect(names(filterPeople(people, "", "private"))).toEqual(["Jamie Chen"]);
    expect(names(filterPeople(people, "", "shared"))).toEqual(["Linda Rivera", "Sam"]);
  });

  it("combines search and filter", () => {
    expect(filterPeople(people, "linda", "private")).toEqual([]);
  });
});
