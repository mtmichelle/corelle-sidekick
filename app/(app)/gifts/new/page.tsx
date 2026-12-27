import { Suspense } from "react";
import { GiftForm } from "@/components/forms/gift-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle } from "@/components/ui";
import { getHousehold, listContacts } from "@/lib/people";
import { createGift } from "../actions";

export default function NewGiftPage({ searchParams }: PageProps<"/gifts/new">) {
  return (
    <Page>
      <PageTitle>Add gift idea</PageTitle>
      <Suspense fallback={<Loading />}>
        <NewGift searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function NewGift({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { contact } = await searchParams;
  const [people, household] = await Promise.all([listContacts(), getHousehold()]);
  const contactId = typeof contact === "string" && people.some((p) => p.id === contact) ? contact : undefined;
  const partnerContactId =
    people.find((p) => household.partner && p.represents_user_id === household.partner.id)?.id ?? null;
  if (people.length === 0) return <p>Add a person first.</p>;
  return (
    <GiftForm
      action={createGift}
      people={people.map((p) => ({ id: p.id, name: p.name, visibility: p.visibility }))}
      contactId={contactId}
      partnerContactId={partnerContactId}
      partnerName={household.partner?.name ?? null}
      submitLabel="Add gift idea"
      cancelHref={contactId ? `/people/${contactId}` : "/people"}
    />
  );
}
