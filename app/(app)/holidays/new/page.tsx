import { Suspense } from "react";
import { HolidayForm } from "@/components/forms/holiday-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle } from "@/components/ui";
import { getHouseholdView } from "@/lib/auth";
import { listTemplates } from "@/lib/occasions";
import { createHoliday } from "../actions";

export default function NewHolidayPage({ searchParams }: PageProps<"/holidays/new">) {
  return (
    <Page>
      <PageTitle>New holiday</PageTitle>
      <Suspense fallback={<Loading />}>
        <NewHoliday searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function NewHoliday({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { year: raw } = await searchParams;
  const year = typeof raw === "string" && /^\d{4}$/.test(raw) ? Number(raw) : null;
  const [view, templates] = await Promise.all([getHouseholdView(), listTemplates()]);
  return (
    <>
      {year !== null && (
        <p className="text-zinc-600 dark:text-zinc-400">
          After adding it, you can add it to {year} on the next screen.
        </p>
      )}
      <HolidayForm
        action={createHoliday}
        templates={templates}
        defaultTemplateId={templates.find((t) => t.name === "Big holiday")?.id ?? templates[0]?.id ?? null}
        partnerName={view.partner?.displayName ?? null}
        year={year}
        cancelHref={year !== null ? `/holidays/${year}` : "/occasions"}
      />
    </>
  );
}
