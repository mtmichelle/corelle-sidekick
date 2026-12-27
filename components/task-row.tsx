import Link from "next/link";
import { setTaskStatus } from "@/app/(app)/tasks/actions";
import { doByLabel } from "@/lib/dates";
import type { HomeTask } from "@/lib/tasks";
import { VisibilityBadge } from "./ui";

// One task on Home: a large Completed (✓) button, then the title (tap it for more:
// skip, snooze, edit) and what it's for.
export function TaskRow({
  task,
  today,
  meId,
  partnerName,
}: {
  task: HomeTask;
  today: string;
  meId: string;
  partnerName: string | null;
}) {
  // Who does it. Only worth saying when there are two of you.
  const assignedTo = !partnerName
    ? null
    : task.assignee_id === null
      ? "Both of us"
      : task.assignee_id === meId
        ? "Me"
        : partnerName;
  const about = task.occasion?.title ?? task.contact?.name;
  const details = [about && `For: ${about}`, doByLabel(task.due_date, today), assignedTo && `Assigned to: ${assignedTo}`].filter(
    (d): d is string => Boolean(d),
  );

  return (
    <li className="flex items-start gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
      <form action={setTaskStatus.bind(null, task.id, "done", undefined)}>
        <button
          type="submit"
          aria-label={`Mark "${task.title}" completed`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-zinc-400 text-lg text-zinc-400 hover:border-zinc-900 hover:text-zinc-900 dark:hover:border-white dark:hover:text-white"
        >
          <span aria-hidden>✓</span>
        </button>
      </form>
      <Link href={`/tasks/${task.id}`} className="flex min-w-0 flex-1 flex-col gap-1 py-1">
        <span className="font-medium">{task.title}</span>
        {/* One detail per line: easier to read than wrapping with dots. */}
        <span className="flex flex-col gap-0.5 text-sm text-zinc-600 dark:text-zinc-400">
          {details.map((d) => (
            <span key={d}>{d}</span>
          ))}
          {task.notes && <span className="italic">Has notes</span>}
          {partnerName && task.visibility === "private" && (
            <span>
              <VisibilityBadge visibility="private" />
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}
