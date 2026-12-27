import Link from "next/link";
import { Suspense } from "react";
import { Loading, Page } from "@/components/loading";
import { TaskRow } from "@/components/task-row";
import { groupTasks, holidayYearToSetUp, type TaskFilter } from "@/lib/task-groups";
import { getHome } from "@/lib/tasks";
import { signOut } from "./actions";
import { setTaskStatus } from "./tasks/actions";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Page>
      <h1 className="text-3xl font-semibold tracking-tight">Sidekick</h1>
      <Suspense fallback={<Loading />}>
        <Tasks searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function Tasks({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { show } = await searchParams;
  const filter: TaskFilter = show === "all" ? "all" : "mine";
  const { view, today, tasks, recentlyFinished, holidayYears } = await getHome();
  const partnerName = view.partner?.displayName ?? null;
  const groups = groupTasks(tasks, today, view.me.id, filter);
  const holidayYear = holidayYearToSetUp(today, holidayYears);

  return (
    <>
      {holidayYear && (
        <Link
          href={`/holidays/${holidayYear}`}
          className="flex flex-col gap-1 rounded-lg border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950"
        >
          <span className="font-medium">Set up holidays for {holidayYear}</span>
          <span className="text-sm text-zinc-700 dark:text-zinc-300">
            Check this year&apos;s dates, then we&apos;ll plan the steps.
          </span>
        </Link>
      )}

      {partnerName && (
        <nav aria-label="Whose tasks" className="flex gap-2 text-sm">
          <FilterLink href="/" active={filter === "mine"}>
            For me
          </FilterLink>
          <FilterLink href="/?show=all" active={filter === "all"}>
            Everyone
          </FilterLink>
        </nav>
      )}

      {groups.length === 0 ? (
        <div className="flex flex-col gap-2 text-zinc-600 dark:text-zinc-400">
          <p>Nothing to do in the next 90 days.</p>
          <p className="text-sm">
            Plan for someone&apos;s birthday from their page in{" "}
            <Link href="/people" className="underline">
              People
            </Link>
            , or see{" "}
            <Link href="/occasions" className="underline">
              Occasions
            </Link>
            .
          </p>
        </div>
      ) : (
        groups.map((group) => (
          <section key={group.key} className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">{group.label}</h2>
            {group.key === "do_now" && (
              <p className="text-sm text-zinc-500">Planned late, so these steps are already due.</p>
            )}
            <ul className="flex flex-col gap-2">
              {group.tasks.map((task) => (
                <TaskRow key={task.id} task={task} today={today} meId={view.me.id} partnerName={partnerName} />
              ))}
            </ul>
          </section>
        ))
      )}

      {recentlyFinished.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer py-2 text-zinc-600 dark:text-zinc-400">Finished recently</summary>
          <ul className="flex flex-col gap-1">
            {recentlyFinished.map((task) => (
              <li key={task.id} className="flex items-center justify-between gap-3">
                <span className="text-zinc-600 line-through dark:text-zinc-400">
                  {task.title}
                  {task.occasion && ` · ${task.occasion.title}`}
                  {task.status === "skipped" && " (skipped)"}
                </span>
                <form action={setTaskStatus.bind(null, task.id, "todo", undefined)}>
                  <button type="submit" className="-m-2 p-3 underline">
                    Undo
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </details>
      )}

      <footer className="mt-6 flex flex-col gap-2 border-t border-zinc-200 pt-4 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
        <p>
          Signed in as <strong>{view.me.displayName}</strong> · Household:{" "}
          {partnerName ? `${view.me.displayName} and ${partnerName}` : view.me.displayName}
        </p>
        <div className="flex flex-wrap gap-4">
          <Link href="/templates" className="underline">
            Templates
          </Link>
          <Link href="/account/password" className="underline">
            Change password
          </Link>
          <form action={signOut}>
            <button type="submit" className="underline">
              Sign out
            </button>
          </form>
        </div>
      </footer>
    </>
  );
}

function FilterLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full px-4 py-2 ${
        active ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "border border-zinc-300 dark:border-zinc-700"
      }`}
    >
      {children}
    </Link>
  );
}
