import Link from "next/link";
import { PasswordForm } from "./password-form";

export default function PasswordPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-6 px-6 py-12">
      <Link href="/" className="text-sm underline">
        ← Home
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Change password</h1>
      <PasswordForm />
    </main>
  );
}
