import Link from "next/link";
import { Suspense } from "react";
import { OccasionForm } from "@/components/forms/occasion-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle } from "@/components/ui";
import { getHouseholdView } from "@/lib/auth";
import { DATE_KINDS, formatMonthDay, todayIn } from "@/lib/dates";
import { visibilityMode } from "@/lib/occasion-view";
import { getDateToPlan, listTemplates, plansForDates } from "@/lib/occasions";
import { redirect } from "next/navigation";
import { createOccasion } from "../actions";

// ?date=<important date id>: "Plan for this" on a person's date.
// No date: a one-off event.
export default function NewOccasionPage({ searchParams }: PageProps<"/occasions/new">) {
  return (
    <Page>
      <Suspense fallback={<Loading />}>
        <NewOccasion searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function NewOccasion({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { date } = await searchParams;
  const [view, templates] = await Promise.all([getHouseholdView(), listTemplates()]);
  const partner = view.partner ? { id: view.partner.id, name: view.partner.displayName } : null;
  const byName = (name: string) => templates.find((t) => t.name === name)?.id ?? templates[0]?.id ?? null;

  if (typeof date === "string") {
    const d = await getDateToPlan(date);
    const existing = (await plansForDates([d.id])).get(d.id);
    if (existing) redirect(`/occasions/${existing}`);

    const what = d.label ?? DATE_KINDS[d.kind].toLowerCase();
    const mode = visibilityMode(d.contact, view.me.id, view.me.id);
    return (
      <>
        <Link href={`/people/${d.contact.id}`} className="text-sm underline">
          ← {d.contact.name}
        </Link>
        <PageTitle>Plan for this</PageTitle>
        <p className="text-zinc-600 dark:text-zinc-400">
          {d.contact.name}&apos;s {what}, {formatMonthDay(d.month, d.day)}. Repeats every year; steps appear on Home
          as they come up.
        </p>
        <OccasionForm
          action={createOccasion}
          kind="date"
          importantDateId={d.id}
          values={{
            title: `${d.contact.name}'s ${what}`,
            template_id: byName("Birthday"),
            visibility: d.contact.visibility === "shared" && mode === "choose" ? "shared" : "private",
            default_assignee_id: null,
          }}
          templates={templates}
          meId={view.me.id}
          partner={partner}
          visibilityMode={mode}
          submitLabel="Plan it"
          cancelHref={`/people/${d.contact.id}`}
        />
      </>
    );
  }

  return (
    <>
      <Link href="/occasions" className="text-sm underline">
        ← Occasions
      </Link>
      <PageTitle>Add an event</PageTitle>
      <p className="text-zinc-600 dark:text-zinc-400">Something happening once, like a wedding or a visit.</p>
      <OccasionForm
        action={createOccasion}
        kind="event"
        values={{ title: "", template_id: byName("Big holiday"), visibility: "shared", default_assignee_id: null }}
        templates={templates}
        meId={view.me.id}
        partner={partner}
        visibilityMode="choose"
        submitLabel="Add event"
        cancelHref="/occasions"
        minDate={todayIn(view.me.timezone)}
      />
    </>
  );
}
