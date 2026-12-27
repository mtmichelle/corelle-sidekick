import Link from "next/link";
import { Suspense } from "react";
import { Loading, Page } from "@/components/loading";
import { PageTitle, VisibilityBadge } from "@/components/ui";
import { DATE_KINDS, formatMonthDay } from "@/lib/dates";
import { plansForDates } from "@/lib/occasions";
import { getHousehold, getPerson } from "@/lib/people";

export default function PersonPage({ params }: PageProps<"/people/[id]">) {
  return (
    <Page>
      <Link href="/people" className="text-sm underline">
        ← People
      </Link>
      <Suspense fallback={<Loading />}>
        <Person params={params} />
      </Suspense>
    </Page>
  );
}

function Section({ title, addHref, addLabel, children }: {
  title: string;
  addHref: string;
  addLabel: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Link href={addHref} className="text-sm underline">
          {addLabel}
        </Link>
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-zinc-500">{children}</p>;
}

async function Person({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ contact, dates, notes, gifts }, household] = await Promise.all([getPerson(id), getHousehold()]);
  const plans = await plansForDates(dates.map((d) => d.id));
  const partnerName = household.partner?.name ?? "your partner";
  const byWhom = (ownerId: string) => (ownerId === household.meId ? "You" : partnerName);
  const isMine = (ownerId: string) => ownerId === household.meId;
  // On a private contact everything is effectively private, whatever it says.
  const shownVisibility = (v: "private" | "shared") => (contact.visibility === "private" ? "private" : v);

  return (
    <>
      <header className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <PageTitle>{contact.name}</PageTitle>
          <Link href={`/people/${contact.id}/edit`} className="-m-2 inline-block p-3 text-sm underline">
            Edit
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          {contact.relationship && <span>{contact.relationship}</span>}
          <VisibilityBadge visibility={contact.visibility} />
          {!isMine(contact.owner_id) && <span>Added by {partnerName}</span>}
        </div>
      </header>

      {(contact.phone || contact.email || contact.address) && (
        <dl className="flex flex-col gap-2 text-sm">
          {contact.phone && (
            <div>
              <dt className="text-zinc-500">Phone</dt>
              <dd><a href={`tel:${contact.phone}`} className="underline">{contact.phone}</a></dd>
            </div>
          )}
          {contact.email && (
            <div>
              <dt className="text-zinc-500">Email</dt>
              <dd><a href={`mailto:${contact.email}`} className="underline">{contact.email}</a></dd>
            </div>
          )}
          {contact.address && (
            <div>
              <dt className="text-zinc-500">Address</dt>
              <dd className="whitespace-pre-line">{contact.address}</dd>
            </div>
          )}
        </dl>
      )}

      <Section title="Important dates" addHref={`/people/${contact.id}/dates/new`} addLabel="Add date">
        {dates.length === 0 ? (
          <Empty>No dates yet.</Empty>
        ) : (
          <ul className="flex flex-col gap-2">
            {dates.map((d) => (
              <li key={d.id} className="flex flex-col gap-1 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <div className="flex items-center justify-between gap-3">
                  <span>
                    <span className="font-medium">{d.label ?? DATE_KINDS[d.kind]}</span>
                    <span className="text-zinc-600 dark:text-zinc-400"> · {formatMonthDay(d.month, d.day, d.year)}</span>
                  </span>
                  <Link href={`/dates/${d.id}/edit`} className="-m-2 inline-block p-3 text-sm underline">
                    Edit
                  </Link>
                </div>
                {plans.has(d.id) ? (
                  <Link href={`/occasions/${plans.get(d.id)}`} className="self-start py-2 text-sm underline">
                    Planned · see steps
                  </Link>
                ) : (
                  <Link
                    href={`/occasions/new?date=${d.id}`}
                    className="self-start rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium dark:border-zinc-700"
                  >
                    Plan for this
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Notes" addHref={`/notes/new?contact=${contact.id}`} addLabel="Add note">
        {notes.length === 0 ? (
          <Empty>No notes yet.</Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {notes.map((n) => (
              <li key={n.id} className="flex flex-col gap-1 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <p className="whitespace-pre-line">{n.body}</p>
                <div className="flex items-center justify-between gap-3 text-xs text-zinc-500">
                  <span className="flex items-center gap-2">
                    {byWhom(n.owner_id)} <VisibilityBadge visibility={shownVisibility(n.visibility)} />
                  </span>
                  {isMine(n.owner_id) && (
                    <Link href={`/notes/${n.id}/edit`} className="-m-2 inline-block p-3 text-sm underline">
                      Edit
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Gift ideas" addHref={`/gifts/new?contact=${contact.id}`} addLabel="Add gift idea">
        {gifts.length === 0 ? (
          <Empty>No gift ideas yet.</Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {gifts.map((g) => (
              <li key={g.id} className="flex flex-col gap-1 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <p className="font-medium">{g.idea}</p>
                {g.link && (
                  <a href={g.link} target="_blank" rel="noopener noreferrer" className="truncate text-sm underline">
                    {g.link}
                  </a>
                )}
                <div className="flex items-center justify-between gap-3 text-xs text-zinc-500">
                  <span className="flex items-center gap-2">
                    {byWhom(g.owner_id)} <VisibilityBadge visibility={shownVisibility(g.visibility)} />
                  </span>
                  {isMine(g.owner_id) && (
                    <Link href={`/gifts/${g.id}/edit`} className="-m-2 inline-block p-3 text-sm underline">
                      Edit
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
