import Link from "next/link";
import { Suspense } from "react";
import { Loading, Page } from "@/components/loading";
import { PageTitle, VisibilityBadge } from "@/components/ui";
import { formatDay } from "@/lib/dates";
import { describeOccasion, KIND_LABELS } from "@/lib/occasion-view";
import { listOccasions } from "@/lib/occasions";
import { holidayYearToSetUp } from "@/lib/task-groups";

export default function OccasionsPage() {
  return (
    <Page>
      <PageTitle>Occasions</PageTitle>
      <Suspense fallback={<Loading />}>
        <Occasions />
      </Suspense>
    </Page>
  );
}

async function Occasions() {
  const { occasions, today, view } = await listOccasions();
  const thisYear = Number(today.slice(0, 4));
  const setUpYear = holidayYearToSetUp(today, []) ?? thisYear;
  const groups = (["holiday", "date", "event"] as const).map((kind) => ({
    kind,
    items: occasions
      .filter((o) => o.kind === kind)
      // Soonest first; ones with nothing coming up yet go last.
      .sort((a, b) =>
        (a.next ? a.next.celebrate_on ?? a.next.date : "9999").localeCompare(
          b.next ? b.next.celebrate_on ?? b.next.date : "9999",
        ),
      ),
  }));

  return (
    <>
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <Link href={`/holidays/${setUpYear}`} className="underline">
          Holidays for {setUpYear}
        </Link>
        <Link href="/holidays/new" className="underline">
          Add a holiday
        </Link>
        <Link href="/occasions/new" className="underline">
          Add an event
        </Link>
        <Link href="/templates" className="underline">
          Templates
        </Link>
      </div>

      {groups.map(({ kind, items }) => (
        <section key={kind} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{KIND_LABELS[kind]}</h2>
          {items.length === 0 ? (
            <p className="text-sm text-zinc-500">
              {kind === "date"
                ? "None yet. Open a person and choose \"Plan for this\" on one of their dates."
                : "None yet."}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {items.map((o) => {
                const day = o.next ? o.next.celebrate_on ?? o.next.date : null;
                return (
                  <li key={o.id}>
                    <Link
                      href={`/occasions/${o.id}`}
                      className="flex flex-col gap-1 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-medium">{o.title}</span>
                        {view.partner && <VisibilityBadge visibility={o.visibility} />}
                      </span>
                      <span className="text-sm text-zinc-600 dark:text-zinc-400">
                        {day ? `Next: ${formatDay(day, day.slice(0, 4) !== String(thisYear))}` : describeOccasion(o)}
                        {o.next?.celebrate_on && " (celebrating on another day)"}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}
