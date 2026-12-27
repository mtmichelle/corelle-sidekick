import { Suspense } from "react";
import { NoteForm } from "@/components/forms/note-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle } from "@/components/ui";
import { getHousehold, listContacts } from "@/lib/people";
import { createNote } from "../actions";

export default function NewNotePage({ searchParams }: PageProps<"/notes/new">) {
  return (
    <Page>
      <PageTitle>Add note</PageTitle>
      <Suspense fallback={<Loading />}>
        <NewNote searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function NewNote({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { contact } = await searchParams;
  const [people, household] = await Promise.all([listContacts(), getHousehold()]);
  const contactId = typeof contact === "string" && people.some((p) => p.id === contact) ? contact : undefined;
  if (people.length === 0) return <p>Add a person first.</p>;
  return (
    <NoteForm
      action={createNote}
      people={people.map((p) => ({ id: p.id, name: p.name, visibility: p.visibility }))}
      contactId={contactId}
      partnerName={household.partner?.name ?? null}
      submitLabel="Add note"
      cancelHref={contactId ? `/people/${contactId}` : "/people"}
    />
  );
}
