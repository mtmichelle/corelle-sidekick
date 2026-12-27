import Link from "next/link";
import { Suspense } from "react";
import { DeleteSection } from "@/components/delete-section";
import { SnoozeForm } from "@/components/forms/snooze-form";
import { TaskForm } from "@/components/forms/task-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle, VisibilityBadge } from "@/components/ui";
import { getHouseholdView } from "@/lib/auth";
import { addDays, formatDay, todayIn } from "@/lib/dates";
import { listContacts } from "@/lib/people";
import { getTask } from "@/lib/tasks";
import { deleteTask, setTaskStatus, snoozeTask, unsnoozeTask, updateTask } from "../actions";

export default function TaskPage({ params }: PageProps<"/tasks/[id]">) {
  return (
    <Page>
      <Link href="/" className="text-sm underline">
        ← Home
      </Link>
      <Suspense fallback={<Loading />}>
        <Task params={params} />
      </Suspense>
    </Page>
  );
}

const secondaryButton =
  "w-full rounded-lg border border-zinc-300 px-4 py-3 font-medium dark:border-zinc-700";

async function Task({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [task, view, people] = await Promise.all([getTask(id), getHouseholdView(), listContacts()]);
  const today = todayIn(view.me.timezone);
  const partner = view.partner ? { id: view.partner.id, name: view.partner.displayName } : null;
  const isMine = task.owner_id === view.me.id;
  const fromOccasion = task.occurrence_id !== null;
  const snoozed = task.snoozed_until !== null && task.snoozed_until > today;
  // Mailing something ("Mail card"): show where to send it.
  const showAddress = /\bmail/i.test(task.title) && Boolean(task.person?.address);

  return (
    <>
      <header className="flex flex-col gap-2">
        <PageTitle>{task.title}</PageTitle>
        <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          {task.occasion && (
            <Link href={`/occasions/${task.occasion.id}`} className="underline">
              {task.occasion.title}
            </Link>
          )}
          <span>Do by: {formatDay(task.due_date, true)}</span>
          {partner && <VisibilityBadge visibility={task.visibility} />}
        </div>
        {snoozed && <p className="text-sm">Snoozed until {formatDay(task.snoozed_until!)}.</p>}
        {showAddress && task.person && (
          <dl className="flex flex-col gap-1 rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
            <dt className="text-zinc-500">
              Address for{" "}
              <Link href={`/people/${task.person.id}`} className="underline">
                {task.person.name}
              </Link>
            </dt>
            <dd className="whitespace-pre-line">{task.person.address}</dd>
          </dl>
        )}
        {task.person && !showAddress && (
          <Link href={`/people/${task.person.id}`} className="text-sm underline">
            {task.person.name}
          </Link>
        )}
        {task.notes && (
          <p className="whitespace-pre-line rounded-lg bg-zinc-100 p-3 text-sm dark:bg-zinc-900">{task.notes}</p>
        )}
      </header>

      {task.status === "todo" ? (
        <div className="flex flex-col gap-3">
          <form action={setTaskStatus.bind(null, task.id, "done", "/")}>
            <button type="submit" className="w-full rounded-lg bg-zinc-900 px-4 py-3 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">
              Completed
            </button>
          </form>
          <form action={setTaskStatus.bind(null, task.id, "skipped", "/")}>
            <button type="submit" className={secondaryButton}>
              Skip this time
            </button>
          </form>
          {snoozed ? (
            <form action={unsnoozeTask.bind(null, task.id)}>
              <button type="submit" className={secondaryButton}>
                Stop snoozing
              </button>
            </form>
          ) : (
            <SnoozeForm action={snoozeTask.bind(null, task.id)} tomorrow={addDays(today, 1)} />
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p>{task.status === "done" ? "Completed." : "Skipped."}</p>
          <form action={setTaskStatus.bind(null, task.id, "todo", `/tasks/${task.id}`)}>
            <button type="submit" className={secondaryButton}>
              Back to to-do
            </button>
          </form>
        </div>
      )}

      <section className="flex flex-col gap-3 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <h2 className="text-lg font-semibold">Edit</h2>
        {fromOccasion && (
          <p className="text-sm text-zinc-500">
            {task.edited
              ? "Changed by hand, so it stays put if the occasion's date changes."
              : "If you change the title or date, this task stops following the occasion's date."}
          </p>
        )}
        <TaskForm
          action={updateTask.bind(null, task.id)}
          task={task}
          people={people.map((p) => ({ id: p.id, name: p.name, visibility: p.visibility }))}
          meId={view.me.id}
          partner={partner}
          canChangeVisibility={isMine}
          lockedDetails={Boolean(task.occasion_id) || !isMine}
          submitLabel="Save"
          cancelHref="/"
          defaultDueDate={today}
        />
      </section>

      {isMine && !fromOccasion && (
        <DeleteSection action={deleteTask.bind(null, task.id)} label="Delete this task" confirm="Delete this task?" />
      )}
    </>
  );
}
