"use client";

import Link from "next/link";
import { useActionState } from "react";
import { changePassword, type PasswordState } from "./actions";

const inputClass =
  "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-900";

export function PasswordForm() {
  const [state, formAction, pending] = useActionState<PasswordState, FormData>(
    changePassword,
    null,
  );

  if (state && "done" in state) {
    return (
      <p role="status">
        Password changed. <Link href="/" className="underline">Back to home</Link>
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="text" name="username" autoComplete="username" hidden readOnly />
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Current password</span>
        <input name="current" type="password" autoComplete="current-password" required className={inputClass} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">New password (12 characters or more)</span>
        <input name="next" type="password" autoComplete="new-password" minLength={12} required className={inputClass} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">New password again</span>
        <input name="repeat" type="password" autoComplete="new-password" minLength={12} required className={inputClass} />
      </label>
      {state && "error" in state && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-zinc-900 px-4 py-3 font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {pending ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}
