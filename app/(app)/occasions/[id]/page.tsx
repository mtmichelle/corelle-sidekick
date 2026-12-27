import Link from "next/link";
import { Suspense } from "react";
import { DeleteSection } from "@/components/delete-section";
import { CelebrateForm } from "@/components/forms/celebrate-form";
import { OccasionForm } from "@/components/forms/occasion-form";
import { StepsForm } from "@/components/forms/steps-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle, VisibilityBadge } from "@/components/ui";
import { formatDay, nextMonthDay } from "@/lib/dates";
import { describeOccasion, visibilityMode } from "@/lib/occasion-view";
import { getOccasion } from "@/lib/occasions";
import { holidayYearToSetUp } from "@/lib/task-groups";
import { deleteOccasion, saveSteps, setCelebrationDay, updateOccasion } from "../actions";

export default function OccasionPage({ params }: PageProps<"/occasions/[id]">) {
  return (
    <Page>
      <Link href="/occasions" className="text-sm underline">
        ← Occasions
      </Link>
      <Suspense fallback={<Loading />}>
        <Occasion params={params} />
      </Suspense>
    </Page>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-zinc-200 pt-6 dark:border-zinc-800">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

async function Occasion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { view, today, occasion, templates, steps, occurrences, holidayYears } = await getOccasion(id);
  const partner = view.partner ? { id: view.partner.id, name: view.partner.displayName } : null;
  const contact = occasion.important_date?.contact ?? null;
  const isOwner = occasion.owner_id === view.me.id;
  const template = templates.find((t) => t.id === occasion.template_id);
  const forWhom =
    occasion.default_assignee_id === null
      ? partner
        ? "both of you"
        : null
      : occasion.default_assignee_id === view.me.id
        ? "you"
        : partner?.name;

  // Not created yet: a person's next date more than 90 days away, or a
  // holiday whose year isn't set up.
  const d = occasion.important_date;
  const upcomingDate = d ? nextMonthDay(d.month, d.day, today, d.leap_day_rule) : null;
  // The holiday year Home works with (next year from December 26).
  const activeYear = holidayYearToSetUp(today, [])!;
  const yearSetUp = holidayYears.includes(activeYear);

  return (
    <>
      <header className="flex flex-col gap-2">
        <PageTitle>{occasion.title}</PageTitle>
        <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          {contact && (
            <Link href={`/people/${contact.id}`} className="underline">
              {contact.name}
            </Link>
          )}
          <span>{describeOccasion(occasion)}</span>
          {partner && <VisibilityBadge visibility={occasion.visibility} />}
        </div>
        {forWhom && <p className="text-sm text-zinc-600 dark:text-zinc-400">Steps are for {forWhom}.</p>}
      </header>

      <Section title="Coming up">
        {occurrences.length === 0 ? (
          <p className="text-sm text-zinc-500">
            {occasion.kind === "holiday" ? (
              yearSetUp ? (
                <>
                  Nothing coming up in {activeYear}.{" "}
                  <Link href={`/holidays/${activeYear}`} className="underline">
                    Holidays for {activeYear}
                  </Link>
                </>
              ) : (
                <>
                  {activeYear} isn&apos;t set up yet.{" "}
                  <Link href={`/holidays/${activeYear}`} className="underline">
                    Set up {activeYear}
                  </Link>
                </>
              )
            ) : upcomingDate ? (
              `Next: ${formatDay(upcomingDate, true)}. Steps appear on Home 90 days before each one is due.`
            ) : (
              "Nothing coming up."
            )}
          </p>
        ) : (
          <ul className="flex flex-col gap-4">
            {occurrences.map((occ) => (
              <li key={occ.id} className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <p>
                  <span className="font-medium">{formatDay(occ.date, true)}</span>
                  {occ.celebrate_on && (
                    <span className="text-zinc-600 dark:text-zinc-400">
                      {" "}
                      · celebrating {formatDay(occ.celebrate_on)}
                    </span>
                  )}
                </p>
                <CelebrateForm
                  action={setCelebrationDay.bind(null, occ.id, occasion.id, occ.date)}
                  officialDate={occ.date}
                  celebrateOn={occ.celebrate_on}
                />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {template && (
        <Section title="Steps">
          <p className="text-sm text-zinc-500">
            From the{" "}
            <Link href={`/templates/${template.id}`} className="underline">
              {template.name}
            </Link>{" "}
            template. Changes here are just for {occasion.title}.
          </p>
          <StepsForm action={saveSteps.bind(null, occasion.id)} steps={steps} />
        </Section>
      )}

      <Section title="Settings">
        <OccasionForm
          action={updateOccasion.bind(null, occasion.id)}
          kind={occasion.kind}
          values={occasion}
          templates={templates}
          meId={view.me.id}
          partner={partner}
          visibilityMode={visibilityMode(contact, occasion.owner_id, view.me.id)}
          submitLabel="Save"
          cancelHref={`/occasions/${occasion.id}`}
        />
      </Section>

      {isOwner && (
        <DeleteSection
          action={deleteOccasion.bind(null, occasion.id)}
          label="Stop planning this"
          confirm="Stop planning this? Unfinished steps are removed; finished ones stay in history."
        />
      )}
    </>
  );
}
