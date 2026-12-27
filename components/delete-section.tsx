import { ConfirmSubmit } from "./confirm-submit";

// The delete button at the bottom of an edit page, set apart from the form so
// it isn't tapped by accident. Still asks for confirmation.
export function DeleteSection({
  action,
  label,
  confirm,
}: {
  action: () => Promise<void>;
  label: string;
  confirm: string;
}) {
  return (
    <form action={action} className="mt-4 border-t border-zinc-200 pt-6 dark:border-zinc-800">
      <ConfirmSubmit
        message={confirm}
        className="w-full rounded-lg border border-red-300 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900 dark:text-red-400"
      >
        {label}
      </ConfirmSubmit>
    </form>
  );
}
