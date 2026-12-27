import { Suspense } from "react";
import { LoginForm } from "./login-form";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Sidekick</h1>
      <Suspense fallback={null}>
        <AccountNotice searchParams={searchParams} />
      </Suspense>
      <LoginForm />
    </main>
  );
}

// Shown when a signed-in account has no household (see getHouseholdView).
async function AccountNotice({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { account } = await searchParams;
  if (account !== "missing") return null;
  return (
    <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
      That account isn&apos;t set up for Sidekick, or it changed. Please sign in again.
    </p>
  );
}
