import Link from "next/link";
import { Suspense } from "react";
import { Loading, Page } from "@/components/loading";
import { PeopleList } from "@/components/people-list";
import { PageTitle } from "@/components/ui";
import { getHousehold, listContacts } from "@/lib/people";

export default function PeoplePage() {
  return (
    <Page>
      <div className="flex items-center justify-between">
        <PageTitle>People</PageTitle>
        <Link href="/people/new" className="text-sm underline">
          Add person
        </Link>
      </div>
      <Suspense fallback={<Loading />}>
        <People />
      </Suspense>
    </Page>
  );
}

async function People() {
  const [people, household] = await Promise.all([listContacts(), getHousehold()]);
  return (
    <PeopleList
      people={people.map((p) => ({
        id: p.id,
        name: p.name,
        subtitle:
          p.represents_user_id === household.meId
            ? "You"
            : p.represents_user_id
              ? "Your partner"
              : p.relationship,
        visibility: p.visibility,
      }))}
    />
  );
}
