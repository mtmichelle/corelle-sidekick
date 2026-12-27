import Link from "next/link";
import { Suspense } from "react";
import { DeleteSection } from "@/components/delete-section";
import { GiftForm } from "@/components/forms/gift-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle } from "@/components/ui";
import { getGift, getHousehold, listContacts } from "@/lib/people";
import { deleteGift, updateGift } from "../../actions";

export default function EditGiftPage({ params }: PageProps<"/gifts/[id]/edit">) {
  return (
    <Page>
      <Suspense fallback={<Loading />}>
        <EditGift params={params} />
      </Suspense>
    </Page>
  );
}

async function EditGift({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [gift, household, people] = await Promise.all([getGift(id), getHousehold(), listContacts()]);
  const partnerContactId =
    people.find((p) => household.partner && p.represents_user_id === household.partner.id)?.id ?? null;
  return (
    <>
      <Link href={`/people/${gift.contact_id}`} className="text-sm underline">← Back</Link>
      <PageTitle>Edit gift idea</PageTitle>
      <GiftForm
        action={updateGift.bind(null, gift.id, gift.contact_id)}
        contactId={gift.contact_id}
        partnerContactId={partnerContactId}
        gift={gift}
        contactVisibility={gift.contact.visibility}
        partnerName={household.partner?.name ?? null}
        submitLabel="Save"
        cancelHref={`/people/${gift.contact_id}`}
      />
      <DeleteSection action={deleteGift.bind(null, gift.id, gift.contact_id)} label="Delete this gift idea" confirm="Delete this gift idea?" />
    </>
  );
}
