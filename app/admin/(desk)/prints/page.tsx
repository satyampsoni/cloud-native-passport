import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/data";
import { PrintHistoryTable } from "./print-history-table";

export const metadata: Metadata = { title: "Print history" };

export default function PrintsPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Print history</h1>
      <p className="mt-1 text-sm text-muted">
        Every print request is recorded as <em>awaiting confirmation</em> until an administrator confirms the outcome.
      </p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-paper" />}>
          <Jobs />
        </Suspense>
      </div>
    </>
  );
}

async function Jobs() {
  const { repo } = await requireAdmin();
  const jobs = await repo.listPrintJobs({ limit: 300 });
  return <PrintHistoryTable jobs={jobs} />;
}
