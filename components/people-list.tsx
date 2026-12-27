"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { inputClass, VisibilityBadge } from "./ui";

export type PersonRow = {
  id: string;
  name: string;
  subtitle: string | null;
  visibility: "private" | "shared";
};

type Filter = "all" | "shared" | "private";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "shared", label: "Shared" },
  { value: "private", label: "Only me" },
];

// Filters in the browser. The list only ever holds people the signed-in user
// can already see, so searching can't reveal anything else.
export function filterPeople(people: PersonRow[], query: string, filter: Filter) {
  const q = query.trim().toLocaleLowerCase();
  return people.filter((p) => {
    if (filter !== "all" && p.visibility !== filter) return false;
    if (!q) return true;
    return (
      p.name.toLocaleLowerCase().includes(q) ||
      (p.subtitle?.toLocaleLowerCase().includes(q) ?? false)
    );
  });
}

export function PeopleList({ people }: { people: PersonRow[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const shown = useMemo(() => filterPeople(people, query, filter), [people, query, filter]);

  if (people.length === 0) {
    return <p className="text-zinc-600 dark:text-zinc-400">No one here yet. Add someone with the + button.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by name or relationship"
        aria-label="Search people"
        className={inputClass}
      />
      <div role="group" aria-label="Show" className="flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={`rounded-full border px-3 py-1 text-sm ${
              filter === f.value
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "border-zinc-300 dark:border-zinc-700"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="text-sm text-zinc-500">No matches.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {shown.map((p) => (
            <li key={p.id}>
              <Link href={`/people/${p.id}`} className="flex items-center justify-between gap-3 py-3">
                <span className="flex flex-col">
                  <span className="font-medium">{p.name}</span>
                  {p.subtitle && <span className="text-sm text-zinc-500">{p.subtitle}</span>}
                </span>
                <VisibilityBadge visibility={p.visibility} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
