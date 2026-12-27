import Link from "next/link";
import { Suspense } from "react";
import { getHouseholdView } from "@/lib/auth";
import { signOut } from "./actions";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Sidekick</h1>
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <Household />
      </Suspense>
    </main>
  );
}

async function Household() {
  const { me, partner, householdName } = await getHouseholdView();

  return (
    <section className="flex flex-col gap-4">
      <p>
        Signed in as <strong>{me.displayName}</strong> · Household:{" "}
        {partner ? `${me.displayName} and ${partner.displayName}` : me.displayName}
      </p>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {householdName} · {me.timezone}
      </p>
      <div className="flex gap-4 text-sm">
        <Link href="/account/password" className="underline">
          Change password
        </Link>
        <form action={signOut}>
          <button type="submit" className="underline">
            Sign out
          </button>
        </form>
      </div>
    </section>
  );
}
