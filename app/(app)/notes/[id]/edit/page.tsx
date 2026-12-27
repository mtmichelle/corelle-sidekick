import Link from "next/link";
import { Suspense } from "react";
import { DeleteSection } from "@/components/delete-section";
import { NoteForm } from "@/components/forms/note-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle } from "@/components/ui";
import { getHousehold, getNote } from "@/lib/people";
import { deleteNote, updateNote } from "../../actions";

export default function EditNotePage({ params }: PageProps<"/notes/[id]/edit">) {
  return (
    <Page>
      <Suspense fallback={<Loading />}>
        <EditNote params={params} />
      </Suspense>
    </Page>
  );
}

async function EditNote({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [note, household] = await Promise.all([getNote(id), getHousehold()]);
  return (
    <>
      <Link href={`/people/${note.contact_id}`} className="text-sm underline">← Back</Link>
      <PageTitle>Edit note</PageTitle>
      <NoteForm
        action={updateNote.bind(null, note.id, note.contact_id)}
        note={note}
        contactVisibility={note.contact.visibility}
        partnerName={household.partner?.name ?? null}
        submitLabel="Save"
        cancelHref={`/people/${note.contact_id}`}
      />
      <DeleteSection action={deleteNote.bind(null, note.id, note.contact_id)} label="Delete this note" confirm="Delete this note?" />
    </>
  );
}
