export function Loading() {
  return <p className="text-zinc-500">Loading…</p>;
}

export function Page({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 py-8">{children}</main>;
}
