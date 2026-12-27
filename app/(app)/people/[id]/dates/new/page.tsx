import Link from "next/link";
import { Suspense } from "react";
import { DateForm } from "@/components/forms/date-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle } from "@/components/ui";
import { getPerson } from "@/lib/people";
import { addDate } from "../../../actions";

export default function NewDatePage({ params }: PageProps<"/people/[id]/dates/new">) {
  return (
    <Page>
      <Suspense fallback={<Loading />}>
        <NewDate params={params} />
      </Suspense>
    </Page>
  );
}

async function NewDate({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { contact } = await getPerson(id);
  return (
    <>
      <Link href={`/people/${contact.id}`} className="text-sm underline">← {contact.name}</Link>
      <PageTitle>Add a date for {contact.name}</PageTitle>
      <DateForm action={addDate.bind(null, contact.id)} submitLabel="Add date" cancelHref={`/people/${contact.id}`} />
    </>
  );
}
