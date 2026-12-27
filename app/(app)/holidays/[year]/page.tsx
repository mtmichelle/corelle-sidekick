import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AddHolidayForm, HolidayYearForm } from "@/components/forms/holiday-year-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle } from "@/components/ui";
import { formatDay } from "@/lib/dates";
import { getHolidayYear } from "@/lib/occasions";
import { addHolidayToYear, setUpHolidayYear } from "../actions";

export default function HolidayYearPage({ params }: PageProps<"/holidays/[year]">) {
  return (
    <Page>
      <Link href="/occasions" className="text-sm underline">
        ← Occasions
      </Link>
      <Suspense fallback={<Loading />}>
        <HolidayYear params={params} />
      </Suspense>
    </Page>
  );
}

async function HolidayYear({ params }: { params: Promise<{ year: string }> }) {
  const { year: raw } = await params;
  const year = Number(raw);
  if (!/^\d{4}$/.test(raw) || year < 2000 || year > 2100) notFound();
  const { holidays, isSetUp } = await getHolidayYear(year);

  const nav = (
    <div className="flex gap-4 text-sm">
      <Link href={`/holidays/${year - 1}`} className="underline">
        ← {year - 1}
      </Link>
      <Link href={`/holidays/${year + 1}`} className="underline">
        {year + 1} →
      </Link>
      <Link href={`/holidays/new?year=${year}`} className="ml-auto underline">
        New holiday
      </Link>
    </div>
  );

  if (!isSetUp) {
    return (
      <>
        <PageTitle>Set up holidays for {year}</PageTitle>
        {nav}
        <p className="text-zinc-600 dark:text-zinc-400">
          Our usual holidays are ticked. Check the dates, untick any you&apos;re skipping, then confirm. Steps appear on
          Home as they come up.
        </p>
        <HolidayYearForm action={setUpHolidayYear.bind(null, year)} year={year} holidays={holidays} />
      </>
    );
  }

  const added = holidays.filter((h) => h.set_up);
  const notAdded = holidays.filter((h) => !h.set_up);
  return (
    <>
      <PageTitle>Holidays for {year}</PageTitle>
      {nav}
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Planned</h2>
        {added.length === 0 ? (
          <p className="text-sm text-zinc-500">None.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {added.map((h) => (
              <li key={h.occasion_id}>
                <Link
                  href={`/occasions/${h.occasion_id}`}
                  className="flex flex-col rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
                >
                  <span className="font-medium">{h.title}</span>
                  <span className="text-sm text-zinc-600 dark:text-zinc-400">
                    {h.planned_date && formatDay(h.planned_date)}
                    {h.celebrate_on && ` · celebrating ${formatDay(h.celebrate_on)}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      {notAdded.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Not planned for {year}</h2>
          <ul className="flex flex-col gap-3">
            {notAdded.map((h) => (
              <li key={h.occasion_id} className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <span>
                  <span className="font-medium">{h.title}</span>
                  {h.suggested_date && (
                    <span className="text-sm text-zinc-600 dark:text-zinc-400"> · {formatDay(h.suggested_date)}</span>
                  )}
                </span>
                <AddHolidayForm action={addHolidayToYear.bind(null, h.occasion_id, year)} year={year} holiday={h} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
