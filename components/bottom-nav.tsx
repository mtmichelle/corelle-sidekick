"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Home", match: (p: string) => p === "/" },
  { href: "/occasions", label: "Occasions", match: (p: string) => /^\/(occasions|holidays|templates)/.test(p) },
  { href: "/people", label: "People", match: (p: string) => p.startsWith("/people") },
];

// The bar itself. `pathname` is empty while the page is still loading, so
// nothing is highlighted yet.
export function BottomNavBar({ pathname }: { pathname: string }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 border-t border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-black/90"
    >
      <ul className="mx-auto flex max-w-md">
        {TABS.map((tab) => {
          const active = pathname !== "" && tab.match(pathname);
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`block py-3 text-center text-sm ${
                  active ? "font-semibold text-zinc-900 dark:text-white" : "text-zinc-500"
                }`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function BottomNav() {
  return <BottomNavBar pathname={usePathname()} />;
}
