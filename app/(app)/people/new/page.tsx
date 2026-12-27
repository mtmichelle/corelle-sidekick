import { Suspense } from "react";
import { ContactForm } from "@/components/forms/contact-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle } from "@/components/ui";
import { getHousehold } from "@/lib/people";
import { createContact } from "../actions";

export default function NewPersonPage() {
  return (
    <Page>
      <PageTitle>Add person</PageTitle>
      <Suspense fallback={<Loading />}>
        <NewPersonForm />
      </Suspense>
    </Page>
  );
}

async function NewPersonForm() {
  const household = await getHousehold();
  return (
    <ContactForm
      action={createContact}
      showVisibility
      partnerName={household.partner?.name ?? null}
      submitLabel="Add person"
      cancelHref="/people"
    />
  );
}
