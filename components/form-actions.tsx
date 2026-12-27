import Link from "next/link";
import { SubmitButton } from "./submit-button";

// Save button with a Cancel link under it, used by every form.
export function FormActions({ submitLabel, cancelHref }: { submitLabel: string; cancelHref: string }) {
  return (
    <div className="flex flex-col gap-3">
      <SubmitButton>{submitLabel}</SubmitButton>
      <Link href={cancelHref} className="py-2 text-center text-sm underline">
        Cancel
      </Link>
    </div>
  );
}
