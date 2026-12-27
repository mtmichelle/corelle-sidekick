import { Suspense } from "react";
import { TaskForm } from "@/components/forms/task-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle } from "@/components/ui";
import { getHouseholdView } from "@/lib/auth";
import { todayIn } from "@/lib/dates";
import { listContacts } from "@/lib/people";
import { createTask } from "../actions";

export default function NewTaskPage({ searchParams }: PageProps<"/tasks/new">) {
  return (
    <Page>
      <PageTitle>Add task</PageTitle>
      <Suspense fallback={<Loading />}>
        <NewTask searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function NewTask({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { contact } = await searchParams;
  const [people, view] = await Promise.all([listContacts(), getHouseholdView()]);
  const contactId = typeof contact === "string" && people.some((p) => p.id === contact) ? contact : null;
  return (
    <TaskForm
      action={createTask}
      task={
        contactId
          ? { title: "", notes: null, due_date: todayIn(view.me.timezone), visibility: "private", assignee_id: view.me.id, contact_id: contactId }
          : undefined
      }
      people={people.map((p) => ({ id: p.id, name: p.name, visibility: p.visibility }))}
      meId={view.me.id}
      partner={view.partner ? { id: view.partner.id, name: view.partner.displayName } : null}
      canChangeVisibility
      submitLabel="Add task"
      cancelHref={contactId ? `/people/${contactId}` : "/"}
      defaultDueDate={todayIn(view.me.timezone)}
    />
  );
}
