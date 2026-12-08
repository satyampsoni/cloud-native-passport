import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/data";
import { DEFAULT_TEMPLATE } from "@/lib/sticker/default-template";
import { TemplateEditor } from "./template-editor";

export const metadata: Metadata = { title: "Template" };

export default function TemplatePage() {
  return (
    <Suspense fallback={<div className="h-[600px] animate-pulse rounded-lg bg-paper" />}>
      <Editor />
    </Suspense>
  );
}

async function Editor() {
  const { repo } = await requireAdmin();
  const template = await repo.getTemplate();
  return <TemplateEditor initial={template} defaults={DEFAULT_TEMPLATE} />;
}
