import Link from "next/link";
import { Suspense } from "react";
import { DeleteSection } from "@/components/delete-section";
import { DateForm } from "@/components/forms/date-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle } from "@/components/ui";
import { getDate } from "@/lib/people";
import { deleteDate, updateDate } from "../../../people/actions";

export default function EditDatePage({ params }: PageProps<"/dates/[id]/edit">) {
  return (
    <Page>
      <Suspense fallback={<Loading />}>
        <EditDate params={params} />
      </Suspense>
    </Page>
  );
}

async function EditDate({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const date = await getDate(id);
  return (
    <>
      <Link href={`/people/${date.contact_id}`} className="text-sm underline">← Back</Link>
      <PageTitle>Edit date</PageTitle>
      <DateForm action={updateDate.bind(null, date.id, date.contact_id)} date={date} submitLabel="Save" cancelHref={`/people/${date.contact_id}`} />
      <DeleteSection action={deleteDate.bind(null, date.id, date.contact_id)} label="Delete this date" confirm="Delete this date?" />
    </>
  );
}
