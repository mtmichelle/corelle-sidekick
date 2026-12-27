"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

// The "+" button on every screen. On a person's page, task, note and gift
// idea start with that person already chosen.
export function QuickAdd() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const personId = pathname.match(/^\/people\/([0-9a-f-]{36})/i)?.[1];
  const forPerson = personId ? `?contact=${personId}` : "";

  const items = [
    { href: `/tasks/new${forPerson}`, label: "Task" },
    { href: "/people/new", label: "Person" },
    { href: `/notes/new${forPerson}`, label: "Note" },
    { href: `/gifts/new${forPerson}`, label: "Gift idea" },
  ];

  return (
    <div className="fixed bottom-16 right-4 z-10 flex flex-col items-end gap-2">
      {open && (
        <ul
          id="quick-add-menu"
          className="flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
        >
          {items.map((item) => (
            <li key={item.label}>
              <Link
                href={item.href}
                onClick={() => setOpen(false)}
                className="block px-5 py-3 text-base hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        aria-expanded={open}
        aria-controls="quick-add-menu"
        aria-label={open ? "Close quick add" : "Quick add"}
        onClick={() => setOpen((v) => !v)}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-900 text-3xl text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-900"
      >
        <span aria-hidden>{open ? "×" : "+"}</span>
      </button>
    </div>
  );
}
