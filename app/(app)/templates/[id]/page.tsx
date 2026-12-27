import Link from "next/link";
import { Suspense } from "react";
import { TemplateForm } from "@/components/forms/template-form";
import { Loading, Page } from "@/components/loading";
import { PageTitle } from "@/components/ui";
import { getTemplate } from "@/lib/occasions";
import { saveTemplate } from "../actions";

export default function TemplatePage({ params }: PageProps<"/templates/[id]">) {
  return (
    <Page>
      <Link href="/templates" className="text-sm underline">
        ← Templates
      </Link>
      <Suspense fallback={<Loading />}>
        <Template params={params} />
      </Suspense>
    </Page>
  );
}

async function Template({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const template = await getTemplate(id);
  return (
    <>
      <PageTitle>{template.name}</PageTitle>
      <TemplateForm action={saveTemplate.bind(null, template.id)} name={template.name} steps={template.template_steps} />
    </>
  );
}
