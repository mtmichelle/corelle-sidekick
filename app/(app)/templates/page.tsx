import Link from "next/link";
import { Suspense } from "react";
import { NewTemplateForm } from "@/components/forms/template-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle } from "@/components/ui";
import { listTemplates } from "@/lib/occasions";
import { createTemplate } from "./actions";

export default function TemplatesPage() {
  return (
    <Page>
      <Link href="/occasions" className="text-sm underline">
        ← Occasions
      </Link>
      <PageTitle>Templates</PageTitle>
      <p className="text-zinc-600 dark:text-zinc-400">
        Checklists with timing, shared by both of you. Each occasion uses one, and can adjust its steps.
      </p>
      <Suspense fallback={<Loading />}>
        <Templates />
      </Suspense>
    </Page>
  );
}

async function Templates() {
  const templates = await listTemplates();
  return (
    <>
      <ul className="flex flex-col gap-2">
        {templates.map((t) => (
          <li key={t.id}>
            <Link href={`/templates/${t.id}`} className="flex flex-col rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <span className="font-medium">{t.name}</span>
              <span className="text-sm text-zinc-600 dark:text-zinc-400">
                {t.template_steps.length} {t.template_steps.length === 1 ? "step" : "steps"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <NewTemplateForm action={createTemplate} />
    </>
  );
}
