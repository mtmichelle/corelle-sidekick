"use client";

import { useFormStatus } from "react-dom";
import { primaryButtonClass } from "./ui";

export function SubmitButton({ children, pendingText = "Saving…" }: { children: React.ReactNode; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={primaryButtonClass}>
      {pending ? pendingText : children}
    </button>
  );
}
