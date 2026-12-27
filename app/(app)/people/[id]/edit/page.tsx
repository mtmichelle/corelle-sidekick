import Link from "next/link";
import { Suspense } from "react";
import { DeleteSection } from "@/components/delete-section";
import { ContactForm } from "@/components/forms/contact-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle } from "@/components/ui";
import { getHousehold, getPerson } from "@/lib/people";
import { deleteContact, updateContact } from "../../actions";

export default function EditPersonPage({ params }: PageProps<"/people/[id]/edit">) {
  return (
    <Page>
      <Suspense fallback={<Loading />}>
        <EditPerson params={params} />
      </Suspense>
    </Page>
  );
}

async function EditPerson({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ contact }, household] = await Promise.all([getPerson(id), getHousehold()]);
  const isOwner = contact.owner_id === household.meId;
  const isMember = contact.represents_user_id !== null;

  return (
    <>
      <Link href={`/people/${contact.id}`} className="text-sm underline">
        ← {contact.name}
      </Link>
      <PageTitle>Edit {contact.name}</PageTitle>
      <ContactForm
        action={updateContact.bind(null, contact.id)}
        contact={contact}
        // Only the owner can change who sees it; member contacts are always shared.
        showVisibility={isOwner && !isMember}
        partnerName={household.partner?.name ?? null}
        submitLabel="Save"
        cancelHref={`/people/${contact.id}`}
      />
      {isOwner && !isMember && (
        <DeleteSection
          action={deleteContact.bind(null, contact.id)}
          label={`Delete ${contact.name}`}
          confirm={`Delete ${contact.name}? Your notes and gift ideas for them will be deleted too.`}
        />
      )}
    </>
  );
}
